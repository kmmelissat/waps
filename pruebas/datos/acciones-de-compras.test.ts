import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { crearOrdenDeCompra } from "@/datos/agente/ordenes";
import { existencia } from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { cancelarOrden, listarOrdenes, recibirOrden } = await import("@/servidor/acciones/compras");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
});
afterAll(async () => {
  await conexion.end();
});

function como(rol: "dueno" | "sucursal" | "repartidor") {
  sesion.actual = { id: e.usuarioId, nombre: "P", rol, sucursalesIds: rol === "sucursal" ? [e.centroId] : [] };
}

async function crear(productoId: string, cantidad: number): Promise<string> {
  const creada = await crearOrdenDeCompra(db, {
    propuestaId: null,
    proveedorId: e.proveedorId,
    productoId,
    sucursalId: e.centroId,
    cantidad,
    costoUnitarioCentavos: 100,
    costoEstimadoCentavos: 100 * cantidad,
    fechaEsperada: new Date(Date.now() + 5 * 86_400_000),
    creadaPorId: e.usuarioId,
  });
  return creada.ordenId;
}

async function existenciaDe(productoId: string): Promise<number> {
  const [fila] = await db
    .select({ cantidad: existencia.cantidad })
    .from(existencia)
    .where(and(eq(existencia.productoId, productoId), eq(existencia.sucursalId, e.centroId)));
  return fila?.cantidad ?? 0;
}

describe("acciones de compras", () => {
  it("sin sesión o sin ser dueño no se ve ni se cambia nada", async () => {
    const ordenId = await crear(e.accesorioId, 4);
    expect(await listarOrdenes({})).toEqual({ ok: false, error: "sin_sesion" });
    for (const rol of ["sucursal", "repartidor"] as const) {
      como(rol);
      expect(await listarOrdenes({})).toEqual({ ok: false, error: "no_autorizado" });
      expect(await recibirOrden({ ordenId })).toEqual({ ok: false, error: "no_autorizado" });
      expect(await cancelarOrden({ ordenId })).toEqual({ ok: false, error: "no_autorizado" });
    }
    expect(await existenciaDe(e.accesorioId)).toBe(0);
  });

  it("sin órdenes la lista viene vacía", async () => {
    como("dueno");
    const lista = await listarOrdenes({});
    expect(lista).toEqual({ ok: true, datos: { abiertas: [], cerradas: [] } });
  });

  it("el dueño ve la orden abierta con producto, proveedor, sucursal y costo", async () => {
    como("dueno");
    await crear(e.accesorioId, 4);
    const lista = await listarOrdenes({});
    if (!lista.ok) throw new Error("sin lista");
    expect(lista.datos.cerradas).toEqual([]);
    expect(lista.datos.abiertas).toHaveLength(1);
    expect(lista.datos.abiertas[0]).toMatchObject({
      producto: "Cable USB-C",
      proveedor: "Proveedor Uno",
      cantidad: 4,
      estado: "pedida",
      porUnidad: false,
      costoEstimado: "$4.00",
    });
  });

  it("recibir una orden por cantidad suma la existencia y la pasa a cerradas", async () => {
    como("dueno");
    const ordenId = await crear(e.accesorioId, 4);
    expect(await recibirOrden({ ordenId })).toEqual({ ok: true, datos: { ordenId } });
    expect(await existenciaDe(e.accesorioId)).toBe(4);
    const lista = await listarOrdenes({});
    if (!lista.ok) throw new Error("sin lista");
    expect(lista.datos.abiertas).toEqual([]);
    expect(lista.datos.cerradas.map((fila) => fila.estado)).toEqual(["recibida"]);
  });

  it("recibir dos veces la misma orden no suma dos veces", async () => {
    como("dueno");
    const ordenId = await crear(e.accesorioId, 4);
    await recibirOrden({ ordenId });
    expect(await recibirOrden({ ordenId })).toEqual({ ok: false, error: "rechazado", detalle: "ya_aplicada" });
    expect(await existenciaDe(e.accesorioId)).toBe(4);
  });

  it("un equipo por unidad pide un IMEI por cada pieza", async () => {
    como("dueno");
    const ordenId = await crear(e.equipoId, 2);
    const sin = await recibirOrden({ ordenId });
    expect(sin).toEqual({ ok: false, error: "rechazado", detalle: "linea_invalida" });
    const lista = await listarOrdenes({});
    if (!lista.ok) throw new Error("sin lista");
    expect(lista.datos.abiertas[0]?.porUnidad).toBe(true);
  });

  it("cancelar una orden la cierra sin tocar el inventario, y no se puede recibir después", async () => {
    como("dueno");
    const ordenId = await crear(e.accesorioId, 4);
    expect(await cancelarOrden({ ordenId })).toEqual({ ok: true, datos: { ordenId } });
    expect(await existenciaDe(e.accesorioId)).toBe(0);
    expect(await recibirOrden({ ordenId })).toEqual({ ok: false, error: "rechazado", detalle: "transicion_no_permitida" });
    expect(await cancelarOrden({ ordenId })).toEqual({ ok: false, error: "rechazado", detalle: "transicion_no_permitida" });
  });

  it("una orden que no existe se rechaza", async () => {
    como("dueno");
    expect(await recibirOrden({ ordenId: crypto.randomUUID() })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    expect(await recibirOrden({ ordenId: "no-es-un-id" })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});
