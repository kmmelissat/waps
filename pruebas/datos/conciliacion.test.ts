import fc from "fast-check";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad, registrarSalidaPorCantidad, trasladarPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradaDeUnidad, trasladarUnidad } from "@/datos/inventario/por-unidad";
import { consumirReserva, liberarReserva, reservarPorCantidad, reservarUnidad } from "@/datos/inventario/reservas";
import { existencia, movimientoInventario, producto } from "@/datos/esquema";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, crearLineaDePedido, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

function entrada(sucursalId: string, cantidad: number, costo: number) {
  return registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId,
    cantidad: cantidadPositiva(cantidad),
    costoUnitarioCentavos: centavosNoNegativos(costo),
  });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

type Operacion =
  | { tipo: "entrada"; sucursal: 0 | 1; cantidad: number; costo: number }
  | { tipo: "salida"; sucursal: 0 | 1; cantidad: number }
  | { tipo: "traslado"; origen: 0 | 1; cantidad: number }
  | { tipo: "reservar"; sucursal: 0 | 1; cantidad: number }
  | { tipo: "liberar"; indice: number }
  | { tipo: "consumir"; indice: number }
  | { tipo: "equipo"; sucursal: 0 | 1 }
  | { tipo: "reservarEquipo"; indice: number }
  | { tipo: "trasladarEquipo"; indice: number; destino: 0 | 1 };

const sucursalArb = fc.constantFrom<0 | 1>(0, 1);
const operacionArb: fc.Arbitrary<Operacion> = fc.oneof(
  fc.record({ tipo: fc.constant("entrada" as const), sucursal: sucursalArb, cantidad: fc.integer({ min: 1, max: 20 }), costo: fc.integer({ min: 1, max: 5000 }) }),
  fc.record({ tipo: fc.constant("salida" as const), sucursal: sucursalArb, cantidad: fc.integer({ min: 1, max: 15 }) }),
  fc.record({ tipo: fc.constant("traslado" as const), origen: sucursalArb, cantidad: fc.integer({ min: 1, max: 15 }) }),
  fc.record({ tipo: fc.constant("reservar" as const), sucursal: sucursalArb, cantidad: fc.integer({ min: 1, max: 10 }) }),
  fc.record({ tipo: fc.constant("liberar" as const), indice: fc.nat(20) }),
  fc.record({ tipo: fc.constant("consumir" as const), indice: fc.nat(20) }),
  fc.record({ tipo: fc.constant("equipo" as const), sucursal: sucursalArb }),
  fc.record({ tipo: fc.constant("reservarEquipo" as const), indice: fc.nat(10) }),
  fc.record({ tipo: fc.constant("trasladarEquipo" as const), indice: fc.nat(10), destino: sucursalArb }),
);

describe("conciliación de existencias", () => {
  it("cualquier secuencia de operaciones deja lo guardado igual a la suma de movimientos", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(operacionArb, { minLength: 1, maxLength: 25 }), async (operaciones) => {
        await limpiarBase(db);
        e = await crearEscenario(db);
        const sucursales = [e.centroId, e.norteId] as const;
        const reservas: string[] = [];
        const equipos: string[] = [];
        const reservasDeEquipo: string[] = [];

        for (const op of operaciones) {
          switch (op.tipo) {
            case "entrada":
              await registrarEntradaPorCantidad(db, {
                productoId: e.accesorioId,
                sucursalId: sucursales[op.sucursal],
                cantidad: cantidadPositiva(op.cantidad),
                costoUnitarioCentavos: centavosNoNegativos(op.costo),
              });
              break;
            case "salida":
              await registrarSalidaPorCantidad(db, {
                productoId: e.accesorioId,
                sucursalId: sucursales[op.sucursal],
                cantidad: cantidadPositiva(op.cantidad),
              });
              break;
            case "traslado":
              await trasladarPorCantidad(db, {
                productoId: e.accesorioId,
                origenId: sucursales[op.origen],
                destinoId: sucursales[op.origen === 0 ? 1 : 0],
                cantidad: cantidadPositiva(op.cantidad),
              });
              break;
            case "reservar": {
              const r = await reservarPorCantidad(db, {
                productoId: e.accesorioId,
                sucursalId: sucursales[op.sucursal],
                cantidad: cantidadPositiva(op.cantidad),
                pedidoLineaId: await crearLineaDePedido(db, e),
              });
              if (r.ok) reservas.push(r.reservaId);
              break;
            }
            case "liberar": {
              const id = reservas[op.indice % Math.max(reservas.length, 1)];
              if (id !== undefined) await liberarReserva(db, id);
              break;
            }
            case "consumir": {
              const id = reservas[op.indice % Math.max(reservas.length, 1)];
              if (id !== undefined) await consumirReserva(db, id, null);
              break;
            }
            case "equipo":
              equipos.push(
                await idDeUnidad(
                  registrarEntradaDeUnidad(db, {
                    productoId: e.equipoId,
                    sucursalId: sucursales[op.sucursal],
                    identificador: identificadorUnico(),
                    condicion: "usado",
                    costoCentavos: centavosNoNegativos(9000),
                  }),
                ),
              );
              break;
            case "reservarEquipo": {
              const id = equipos[op.indice % Math.max(equipos.length, 1)];
              if (id !== undefined) {
                const r = await reservarUnidad(db, id, await crearLineaDePedido(db, e, { unidadId: id }));
                if (r.ok) reservasDeEquipo.push(r.reservaId);
              }
              break;
            }
            case "trasladarEquipo": {
              const id = equipos[op.indice % Math.max(equipos.length, 1)];
              if (id !== undefined) await trasladarUnidad(db, id, sucursales[op.destino]);
              break;
            }
          }
        }

        expect(await conciliar(db)).toEqual([]);
        const filas = await db.select().from(existencia);
        for (const fila of filas) {
          expect(fila.reservada).toBeLessThanOrEqual(fila.cantidad);
          expect(fila.cantidad).toBeGreaterThanOrEqual(0);
        }
      }),
      { numRuns: 40 },
    );
  });

  it("detecta una existencia alterada a mano", async () => {
    await entrada(e.centroId, 10, 100);
    expect(await conciliar(db)).toEqual([]);
    await db.update(existencia).set({ cantidad: 11 }).where(eq(existencia.productoId, e.accesorioId));
    const problemas = await conciliar(db);
    expect(problemas.map((p) => p.tipo)).toEqual(["existencia_vs_movimientos"]);
  });

  it("detecta una reservada que no corresponde a reservas activas", async () => {
    await entrada(e.centroId, 10, 100);
    await db.update(existencia).set({ reservada: 3 }).where(eq(existencia.productoId, e.accesorioId));
    expect((await conciliar(db)).map((p) => p.tipo)).toEqual(["reservada_vs_reservas"]);
  });

  it("detecta un movimiento sin su saldo", async () => {
    await db.insert(movimientoInventario).values({ tipo: "entrada", productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 4 });
    expect((await conciliar(db)).map((p) => p.tipo)).toEqual(["existencia_vs_movimientos"]);
  });
});

describe("costos", () => {
  it("el costo promedio guardado sigue las entradas y los traslados no lo cambian", async () => {
    const leer = async () => (await db.select().from(producto).where(eq(producto.id, e.accesorioId)))[0]?.costoPromedioCentavos;
    await entrada(e.centroId, 10, 100);
    expect(await leer()).toBe(100);
    await entrada(e.norteId, 10, 200);
    expect(await leer()).toBe(150);
    await trasladarPorCantidad(db, {
      productoId: e.accesorioId,
      origenId: e.centroId,
      destinoId: e.norteId,
      cantidad: cantidadPositiva(4),
    });
    expect(await leer()).toBe(150);
    await registrarSalidaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.norteId, cantidad: cantidadPositiva(5) });
    expect(await leer()).toBe(150);
    const [total] = await db.select({ suma: sql<number>`sum(${existencia.cantidad})::int` }).from(existencia);
    expect(total?.suma).toBe(15);
  });

  it("entradas simultáneas del mismo producto dejan un promedio consistente", async () => {
    await Promise.all(
      [100, 200, 300, 400].map((costo) => entrada(e.centroId, 10, costo)),
    );
    const [fila] = await db.select().from(producto).where(eq(producto.id, e.accesorioId));
    expect(fila?.costoPromedioCentavos).toBe(250);
    expect(await conciliar(db)).toEqual([]);
  });
});
