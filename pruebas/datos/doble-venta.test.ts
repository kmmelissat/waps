import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { consumirReserva, liberarReserva, reservarPorCantidad, reservarUnidad } from "@/datos/inventario/reservas";
import { existencia, reserva, unidad } from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, crearLineaDePedido, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(40);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

async function stockDe(cantidad: number) {
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId: e.centroId,
    cantidad: cantidadPositiva(cantidad),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
}

async function estadoDeExistencia() {
  const [fila] = await db
    .select()
    .from(existencia)
    .where(eq(existencia.productoId, e.accesorioId));
  return fila;
}

function lineas(cuantas: number, opciones: { readonly unidadId?: string } = {}): Promise<string[]> {
  return Promise.all(Array.from({ length: cuantas }, () => crearLineaDePedido(db, e, opciones)));
}

function apartar(pedidoLineaId: string, cantidad = 1) {
  return reservarPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId: e.centroId,
    cantidad: cantidadPositiva(cantidad),
    pedidoLineaId,
  });
}

describe("no se vende dos veces: productos por cantidad", () => {
  it("50 reservas simultáneas de 1 unidad contra stock 10: gana exactamente 10", async () => {
    await stockDe(10);
    const resultados = await Promise.all((await lineas(50)).map((lineaId) => apartar(lineaId)));
    expect(resultados.filter((r) => r.ok)).toHaveLength(10);
    expect(resultados.filter((r) => !r.ok)).toHaveLength(40);
    expect((await estadoDeExistencia())?.reservada).toBe(10);
    expect(await conciliar(db)).toEqual([]);
  });

  it("40 reservas simultáneas de tamaños distintos nunca superan el stock", async () => {
    await stockDe(20);
    const tamanos = Array.from({ length: 40 }, (_, i) => (i % 5) + 1);
    const ids = await lineas(tamanos.length);
    const resultados = await Promise.all(tamanos.map((cantidad, i) => apartar(ids[i] ?? "", cantidad)));
    const aceptado = tamanos.reduce((suma, cantidad, i) => suma + (resultados[i]?.ok ? cantidad : 0), 0);
    expect(aceptado).toBeLessThanOrEqual(20);
    expect((await estadoDeExistencia())?.reservada).toBe(aceptado);
    expect(await conciliar(db)).toEqual([]);
  });

  it("reservar y liberar a la vez mantiene todo conciliado", async () => {
    await stockDe(10);
    const primeras = await Promise.all((await lineas(10)).map((lineaId) => apartar(lineaId)));
    const ids = primeras.flatMap((r) => (r.ok ? [r.reservaId] : []));
    expect(ids).toHaveLength(10);
    const mezcla = await Promise.all([
      ...ids.slice(0, 5).map((id) => liberarReserva(db, id)),
      ...(await lineas(20)).map((lineaId) => apartar(lineaId)),
    ]);
    const nuevasAceptadas = mezcla.slice(5).filter((r) => r.ok).length;
    const estado = await estadoDeExistencia();
    expect(estado?.reservada).toBe(5 + nuevasAceptadas);
    expect(estado?.reservada).toBeLessThanOrEqual(10);
    expect(await conciliar(db)).toEqual([]);
  });

  it("consumir en paralelo la misma reserva solo descuenta una vez", async () => {
    await stockDe(10);
    const [lineaId] = await lineas(1);
    const r = await apartar(lineaId ?? "", 3);
    if (!r.ok) throw new Error("debía reservar");
    const resultados = await Promise.all(Array.from({ length: 10 }, () => consumirReserva(db, r.reservaId, null)));
    expect(resultados.filter((x) => x.ok)).toHaveLength(1);
    const estado = await estadoDeExistencia();
    expect(estado?.cantidad).toBe(7);
    expect(estado?.reservada).toBe(0);
    expect(await conciliar(db)).toEqual([]);
  });
});

describe("no se vende dos veces: equipos con IMEI", () => {
  async function crearEquipo() {
    return idDeUnidad(
      registrarEntradaDeUnidad(db, {
        productoId: e.equipoId,
        sucursalId: e.centroId,
        identificador: identificadorUnico(),
        condicion: "nuevo",
        costoCentavos: centavosNoNegativos(15000),
      }),
    );
  }

  it("20 intentos simultáneos de reservar el mismo equipo: gana solo uno", async () => {
    const unidadId = await crearEquipo();
    const ids = await lineas(20, { unidadId });
    const resultados = await Promise.all(ids.map((lineaId) => reservarUnidad(db, unidadId, lineaId)));
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const activas = await db.select().from(reserva).where(eq(reserva.unidadId, unidadId));
    expect(activas).toHaveLength(1);
    expect(await conciliar(db)).toEqual([]);
  });

  it("varios clientes sobre varios equipos: cada equipo se reserva una sola vez", async () => {
    const equipos = await Promise.all(Array.from({ length: 5 }, crearEquipo));
    const intentos = await Promise.all(
      equipos.flatMap((unidadId) => Array.from({ length: 6 }, async () => ({ unidadId, lineaId: await crearLineaDePedido(db, e, { unidadId }) }))),
    );
    const resultados = await Promise.all(intentos.map(({ unidadId, lineaId }) => reservarUnidad(db, unidadId, lineaId)));
    expect(resultados.filter((r) => r.ok)).toHaveLength(5);
    expect(await conciliar(db)).toEqual([]);
  });

  it("un equipo vendido no se puede volver a reservar y liberar lo deja disponible", async () => {
    const unidadId = await crearEquipo();
    const [lineaId] = await lineas(1, { unidadId });
    const reservada = await reservarUnidad(db, unidadId, lineaId ?? "");
    if (!reservada.ok) throw new Error("debía reservar");
    await liberarReserva(db, reservada.reservaId);
    expect((await db.select().from(unidad).where(eq(unidad.id, unidadId)))[0]?.estado).toBe("disponible");

    const segunda = await reservarUnidad(db, unidadId, lineaId ?? "");
    if (!segunda.ok) throw new Error("debía reservar de nuevo");
    await consumirReserva(db, segunda.reservaId, null);
    expect((await reservarUnidad(db, unidadId, lineaId ?? "")).ok).toBe(false);
    expect(await conciliar(db)).toEqual([]);
  });
});
