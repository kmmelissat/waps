import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { consumirReserva, liberarReserva, reservarPorCantidad, reservarUnidad } from "@/datos/inventario/reservas";
import { existencia, reserva, unidad } from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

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

describe("no se vende dos veces: productos por cantidad", () => {
  it("50 reservas simultáneas de 1 unidad contra stock 10: gana exactamente 10", async () => {
    await stockDe(10);
    const resultados = await Promise.all(
      Array.from({ length: 50 }, () =>
        reservarPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(1) }),
      ),
    );
    expect(resultados.filter((r) => r.ok)).toHaveLength(10);
    expect(resultados.filter((r) => !r.ok)).toHaveLength(40);
    expect((await estadoDeExistencia())?.reservada).toBe(10);
    expect(await conciliar(db)).toEqual([]);
  });

  it("40 reservas simultáneas de tamaños distintos nunca superan el stock", async () => {
    await stockDe(20);
    const tamanos = Array.from({ length: 40 }, (_, i) => (i % 5) + 1);
    const resultados = await Promise.all(
      tamanos.map((cantidad) =>
        reservarPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(cantidad) }),
      ),
    );
    const aceptado = tamanos.reduce((suma, cantidad, i) => suma + (resultados[i]?.ok ? cantidad : 0), 0);
    expect(aceptado).toBeLessThanOrEqual(20);
    expect((await estadoDeExistencia())?.reservada).toBe(aceptado);
    expect(await conciliar(db)).toEqual([]);
  });

  it("reservar y liberar a la vez mantiene todo conciliado", async () => {
    await stockDe(10);
    const primeras = await Promise.all(
      Array.from({ length: 10 }, () =>
        reservarPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(1) }),
      ),
    );
    const ids = primeras.flatMap((r) => (r.ok ? [r.reservaId] : []));
    expect(ids).toHaveLength(10);
    const mezcla = await Promise.all([
      ...ids.slice(0, 5).map((id) => liberarReserva(db, id)),
      ...Array.from({ length: 20 }, () =>
        reservarPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(1) }),
      ),
    ]);
    const nuevasAceptadas = mezcla.slice(5).filter((r) => r.ok).length;
    const estado = await estadoDeExistencia();
    expect(estado?.reservada).toBe(5 + nuevasAceptadas);
    expect(estado?.reservada).toBeLessThanOrEqual(10);
    expect(await conciliar(db)).toEqual([]);
  });

  it("consumir en paralelo la misma reserva solo descuenta una vez", async () => {
    await stockDe(10);
    const r = await reservarPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(3) });
    if (!r.ok) throw new Error("debía reservar");
    const resultados = await Promise.all(Array.from({ length: 10 }, () => consumirReserva(db, r.reservaId)));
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
    const resultados = await Promise.all(Array.from({ length: 20 }, () => reservarUnidad(db, unidadId)));
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const activas = await db.select().from(reserva).where(eq(reserva.unidadId, unidadId));
    expect(activas).toHaveLength(1);
    expect(await conciliar(db)).toEqual([]);
  });

  it("varios clientes sobre varios equipos: cada equipo se reserva una sola vez", async () => {
    const equipos = await Promise.all(Array.from({ length: 5 }, crearEquipo));
    const intentos = equipos.flatMap((id) => Array.from({ length: 6 }, () => reservarUnidad(db, id)));
    const resultados = await Promise.all(intentos);
    expect(resultados.filter((r) => r.ok)).toHaveLength(5);
    expect(await conciliar(db)).toEqual([]);
  });

  it("un equipo vendido no se puede volver a reservar y liberar lo deja disponible", async () => {
    const unidadId = await crearEquipo();
    const reservada = await reservarUnidad(db, unidadId);
    if (!reservada.ok) throw new Error("debía reservar");
    await liberarReserva(db, reservada.reservaId);
    expect((await db.select().from(unidad).where(eq(unidad.id, unidadId)))[0]?.estado).toBe("disponible");

    const segunda = await reservarUnidad(db, unidadId);
    if (!segunda.ok) throw new Error("debía reservar de nuevo");
    await consumirReserva(db, segunda.reservaId);
    expect((await reservarUnidad(db, unidadId)).ok).toBe(false);
    expect(await conciliar(db)).toEqual([]);
  });
});
