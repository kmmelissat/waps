import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { productosParaPedido } = await import("@/servidor/acciones/panel");
const { crearPedidoDeSucursal } = await import("@/servidor/acciones/pedidos");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
let imeiCentro = "";

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId: e.centroId,
    cantidad: cantidadPositiva(5),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
  imeiCentro = identificadorUnico();
  const unidad = await registrarEntradaDeUnidad(db, {
    productoId: e.equipoId,
    sucursalId: e.centroId,
    identificador: imeiCentro,
    condicion: "nuevo",
    costoCentavos: centavosNoNegativos(40_000),
  });
  if (!unidad.ok) throw new Error("no se registró la unidad");
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId: e.norteId,
    cantidad: cantidadPositiva(3),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
});
afterAll(async () => {
  await conexion.end();
});

function comoDueno() {
  sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
}

function comoSucursal(sucursalId: string) {
  sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [sucursalId] };
}

describe("productos para un pedido nuevo", () => {
  it("sin sesión o como repartidor no se ofrece nada", async () => {
    expect(await productosParaPedido({ sucursalId: e.centroId })).toEqual({ ok: false, error: "sin_sesion" });
    sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [] };
    expect(await productosParaPedido({ sucursalId: e.centroId })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("una sucursal no ve los productos de otra", async () => {
    comoSucursal(e.centroId);
    expect(await productosParaPedido({ sucursalId: e.norteId })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("ofrece los productos con existencia de esa sucursal, con precio y disponible", async () => {
    comoDueno();
    const centro = await productosParaPedido({ sucursalId: e.centroId });
    expect(centro.ok).toBe(true);
    if (!centro.ok) return;
    const accesorio = centro.datos.find((p) => p.id === e.accesorioId);
    expect(accesorio).toMatchObject({ tipo: "cantidad", disponible: 5 });
    expect(accesorio?.precio).toMatch(/^\$/);
    const equipo = centro.datos.find((p) => p.id === e.equipoId);
    expect(equipo).toMatchObject({ tipo: "unidad", disponible: 1 });
    expect(equipo?.unidades.map((u) => u.identificador)).toEqual([imeiCentro]);

    const norte = await productosParaPedido({ sucursalId: e.norteId });
    expect(norte.ok && norte.datos.map((p) => p.id)).toEqual([e.accesorioId]);
    expect(norte.ok && norte.datos[0]?.disponible).toBe(3);
  });

  it("no ofrece lo agotado ni lo ya reservado", async () => {
    comoDueno();
    const reservado = await crearPedidoDeSucursal({
      sucursalId: e.centroId,
      clienteNombre: "Ana",
      lineas: [
        { tipo: "cantidad", productoId: e.accesorioId, cantidad: 5 },
        { tipo: "unidad", unidadId: (await unidadesDelCentro())[0] ?? "" },
      ],
    });
    expect(reservado.ok).toBe(true);
    const despues = await productosParaPedido({ sucursalId: e.centroId });
    expect(despues.ok && despues.datos).toEqual([]);
  });
});

async function unidadesDelCentro(): Promise<string[]> {
  const resultado = await productosParaPedido({ sucursalId: e.centroId });
  if (!resultado.ok) return [];
  return resultado.datos.flatMap((p) => p.unidades.map((u) => u.id));
}
