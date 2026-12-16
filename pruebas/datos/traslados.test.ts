import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad, trasladarPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradaDeUnidad, trasladarUnidad } from "@/datos/inventario/por-unidad";
import { existencia, movimientoInventario, sucursal, unidad } from "@/datos/esquema";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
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

async function stock(sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId,
    cantidad: cantidadPositiva(cantidad),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
}

function trasladar(origenId: string, destinoId: string, cantidad: number) {
  return trasladarPorCantidad(db, { productoId: e.accesorioId, origenId, destinoId, cantidad: cantidadPositiva(cantidad) });
}

describe("traslado por cantidad", () => {
  it("rechaza el mismo origen y destino y no deja movimientos", async () => {
    await stock(e.centroId, 10);
    const antes = await db.select().from(movimientoInventario);
    expect(await trasladar(e.centroId, e.centroId, 3)).toEqual({ ok: false, motivo: "mismo_origen_y_destino" });
    expect(await db.select().from(movimientoInventario)).toHaveLength(antes.length);
    const [fila] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect(fila?.cantidad).toBe(10);
  });

  it("traslados simultáneos en sentidos opuestos entre las mismas sucursales no se bloquean entre sí", async () => {
    await stock(e.centroId, 100);
    await stock(e.norteId, 100);
    const resultados = await Promise.all(
      Array.from({ length: 40 }, (_, i) => (i % 2 === 0 ? trasladar(e.centroId, e.norteId, 1) : trasladar(e.norteId, e.centroId, 1))),
    );
    expect(resultados.every((r) => r.ok)).toBe(true);
    const filas = await db.select().from(existencia);
    expect(filas.reduce((suma, fila) => suma + fila.cantidad, 0)).toBe(200);
    expect(await conciliar(db)).toEqual([]);
  });

  it("traslados en círculo entre tres sucursales no se bloquean entre sí", async () => {
    const [sur] = await db.insert(sucursal).values({ codigo: "sur", nombre: "Sucursal Sur" }).returning({ id: sucursal.id });
    if (!sur) throw new Error("sin sucursal");
    await stock(e.centroId, 50);
    await stock(e.norteId, 50);
    await stock(sur.id, 50);
    const rutas = [
      [e.centroId, e.norteId],
      [e.norteId, sur.id],
      [sur.id, e.centroId],
    ] as const;
    const resultados = await Promise.all(
      Array.from({ length: 45 }, (_, i) => {
        const [origen, destino] = rutas[i % 3] ?? rutas[0];
        return trasladar(origen, destino, 1);
      }),
    );
    expect(resultados.every((r) => r.ok)).toBe(true);
    expect(await conciliar(db)).toEqual([]);
  });
});

describe("traslado de un equipo", () => {
  it("rechaza trasladarlo a la sucursal donde ya está y no deja movimientos", async () => {
    const id = await idDeUnidad(
      registrarEntradaDeUnidad(db, {
        productoId: e.equipoId,
        sucursalId: e.centroId,
        identificador: identificadorUnico(),
        condicion: "nuevo",
        costoCentavos: centavosNoNegativos(15000),
      }),
    );
    const antes = await db.select().from(movimientoInventario);
    expect(await trasladarUnidad(db, id, e.centroId)).toEqual({ ok: false, motivo: "mismo_origen_y_destino" });
    expect(await db.select().from(movimientoInventario)).toHaveLength(antes.length);
    const [fila] = await db.select().from(unidad).where(eq(unidad.id, id));
    expect(fila?.sucursalId).toBe(e.centroId);
  });
});
