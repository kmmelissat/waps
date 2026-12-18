import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pedido, usuario } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { listarPedidosPorPartes, obtenerPedido } from "@/datos/pedidos/consultas";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(10);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  for (const sucursalId of [e.centroId, e.norteId]) {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId, cantidad: cantidadPositiva(500), costoUnitarioCentavos: centavosNoNegativos(100) });
  }
});
afterAll(async () => {
  await conexion.end();
});

const ahora = new Date();
const horasAtras = (horas: number) => new Date(ahora.getTime() - horas * 3_600_000);

async function nuevoPedido(sucursalId: string, creadoEn?: Date): Promise<string> {
  const creado = await crearPedido(db, {
    sucursalId,
    clienteNombre: "Cliente",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(1) }],
    ahora,
  });
  if (!creado.ok) throw new Error(creado.motivo);
  if (creadoEn !== undefined) await db.update(pedido).set({ creadoEn }).where(eq(pedido.id, creado.pedidoId));
  return creado.pedidoId;
}

async function recorrer(filtro: { alcance: readonly string[] | "todas"; estado?: string; sucursalId?: string }, limite: number) {
  const ids: string[] = [];
  let despuesDe: string | null = null;
  for (let vuelta = 0; vuelta < 50; vuelta += 1) {
    const parte = await listarPedidosPorPartes(db, { ...filtro, limite, despuesDe, ahora });
    ids.push(...parte.filas.map((fila) => fila.id));
    if (parte.siguiente === null) return { ids, vueltas: vuelta + 1 };
    despuesDe = parte.siguiente;
  }
  throw new Error("La paginación no termina");
}

describe("lista de pedidos por partes", () => {
  it("recorre 45 pedidos de 20 en 20 sin repetir ni saltar ninguno, aun con la misma fecha", async () => {
    const mismaFecha = horasAtras(1);
    const creados: string[] = [];
    for (let i = 0; i < 45; i += 1) creados.push(await nuevoPedido(e.centroId, mismaFecha));
    const { ids, vueltas } = await recorrer({ alcance: "todas" }, 20);
    expect(vueltas).toBe(3);
    expect(ids).toHaveLength(45);
    expect(new Set(ids).size).toBe(45);
    expect([...ids].sort()).toEqual([...creados].sort());
  });

  it("pone primero los más recientes", async () => {
    const viejo = await nuevoPedido(e.centroId, horasAtras(5));
    const nuevo = await nuevoPedido(e.centroId, horasAtras(1));
    const medio = await nuevoPedido(e.centroId, horasAtras(3));
    expect((await recorrer({ alcance: "todas" }, 2)).ids).toEqual([nuevo, medio, viejo]);
  });

  it("un pedido nuevo no desplaza las partes que faltan por leer", async () => {
    for (let i = 0; i < 5; i += 1) await nuevoPedido(e.centroId, horasAtras(10 + i));
    const primera = await listarPedidosPorPartes(db, { alcance: "todas", limite: 2, despuesDe: null, ahora });
    await nuevoPedido(e.centroId);
    const segunda = await listarPedidosPorPartes(db, { alcance: "todas", limite: 2, despuesDe: primera.siguiente, ahora });
    const vistos = primera.filas.map((fila) => fila.id);
    expect(segunda.filas).toHaveLength(2);
    expect(segunda.filas.some((fila) => vistos.includes(fila.id))).toBe(false);
  });

  it("filtra por estado y por sucursal, y respeta el alcance", async () => {
    const delCentro = await nuevoPedido(e.centroId);
    const delNorte = await nuevoPedido(e.norteId);
    await cambiarEstadoDePedido(db, { id: delNorte, a: "pagado", usuarioId: e.usuarioId, soloDesde: "cualquiera" });
    expect((await recorrer({ alcance: "todas", estado: "pagado" }, 20)).ids).toEqual([delNorte]);
    expect((await recorrer({ alcance: "todas", sucursalId: e.centroId }, 20)).ids).toEqual([delCentro]);
    expect((await recorrer({ alcance: [e.centroId] }, 20)).ids).toEqual([delCentro]);
    expect((await recorrer({ alcance: [e.centroId], sucursalId: e.norteId }, 20)).ids).toEqual([]);
    expect((await recorrer({ alcance: [] }, 20)).ids).toEqual([]);
  });

  it("un vencido aparece entre los cancelados y marcado como vencido; el cancelado por una persona, no", async () => {
    const vencido = await nuevoPedido(e.centroId, horasAtras(60));
    const cancelado = await nuevoPedido(e.centroId);
    await cambiarEstadoDePedido(db, { id: cancelado, a: "cancelado", usuarioId: e.usuarioId, soloDesde: "cualquiera" });
    const parte = await listarPedidosPorPartes(db, { alcance: "todas", estado: "cancelado", limite: 20, despuesDe: null, ahora });
    expect(Object.fromEntries(parte.filas.map((fila) => [fila.id, fila.vencido]))).toEqual({ [vencido]: true, [cancelado]: false });
    const porPagar = await listarPedidosPorPartes(db, { alcance: "todas", estado: "reservado", limite: 20, despuesDe: null, ahora });
    expect(porPagar.filas).toEqual([]);
  });

  it("entrega el total y la cantidad de líneas de cada pedido de la parte", async () => {
    await nuevoPedido(e.centroId);
    const parte = await listarPedidosPorPartes(db, { alcance: "todas", limite: 20, despuesDe: null, ahora });
    expect(parte.filas[0]).toMatchObject({ total: 500, cantidadDeLineas: 1, sucursal: "Sucursal Centro" });
  });
});

describe("detalle con autor y vencimiento", () => {
  it("nombra a quien hizo cada cambio y deja sin nombre el del sistema", async () => {
    const id = await nuevoPedido(e.centroId, horasAtras(60));
    await db.update(usuario).set({ nombre: "Carla" }).where(eq(usuario.id, e.usuarioId));
    const detalle = await obtenerPedido(db, { pedidoId: id, alcance: "todas", ahora });
    expect(detalle?.historial.map((cambio) => [cambio.a, cambio.autor])).toEqual([
      ["reservado", "Carla"],
      ["cancelado", null],
    ]);
    expect(detalle?.vencido).toBe(true);
  });

  it("un pedido normal no es vencido y uno de otra sucursal no se ve", async () => {
    const id = await nuevoPedido(e.norteId);
    expect((await obtenerPedido(db, { pedidoId: id, alcance: "todas", ahora }))?.vencido).toBe(false);
    expect(await obtenerPedido(db, { pedidoId: id, alcance: [e.centroId], ahora })).toBeNull();
  });
});
