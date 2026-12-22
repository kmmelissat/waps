import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ajustarPorCantidad } from "@/datos/inventario/ajustar";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad, trasladarPorCantidad } from "@/datos/inventario/por-cantidad";
import { existencia, movimientoInventario } from "@/datos/esquema";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

function ajustar(cantidadNueva: number, motivo: string, sucursalId = e.centroId, productoId = e.accesorioId) {
  return ajustarPorCantidad(db, { productoId, sucursalId, cantidadNueva, motivo });
}

async function cantidadEn(sucursalId: string) {
  const [fila] = await db.select().from(existencia).where(eq(existencia.sucursalId, sucursalId));
  return fila?.cantidad ?? 0;
}

describe("ajuste de existencias por cantidad", () => {
  it("baja el conteo y deja un movimiento de ajuste negativo con su motivo", async () => {
    expect(await ajustar(7, "Conteo físico")).toEqual({ ok: true });
    expect(await cantidadEn(e.centroId)).toBe(7);
    const [movimiento] = await db.select().from(movimientoInventario).where(eq(movimientoInventario.tipo, "ajuste"));
    expect(movimiento).toMatchObject({ cantidad: -3, motivo: "Conteo físico", sucursalId: e.centroId, productoId: e.accesorioId });
    expect(await conciliar(db)).toEqual([]);
  });

  it("sube el conteo y deja un movimiento de ajuste positivo", async () => {
    expect(await ajustar(14, "Mercadería sin registrar")).toEqual({ ok: true });
    expect(await cantidadEn(e.centroId)).toBe(14);
    const [movimiento] = await db.select().from(movimientoInventario).where(eq(movimientoInventario.tipo, "ajuste"));
    expect(movimiento?.cantidad).toBe(4);
    expect(await conciliar(db)).toEqual([]);
  });

  it("guarda quién hizo el ajuste y el traslado", async () => {
    expect(await ajustarPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidadNueva: 8, motivo: "Conteo", usuarioId: e.usuarioId })).toEqual({ ok: true });
    expect(await trasladarPorCantidad(db, { productoId: e.accesorioId, origenId: e.centroId, destinoId: e.norteId, cantidad: cantidadPositiva(2), usuarioId: e.usuarioId })).toEqual({ ok: true });
    const movimientos = await db.select().from(movimientoInventario).where(inArray(movimientoInventario.tipo, ["ajuste", "traslado_salida", "traslado_entrada"]));
    expect(movimientos).toHaveLength(3);
    expect(movimientos.every((m) => m.usuarioId === e.usuarioId)).toBe(true);
  });

  it("sin usuario el movimiento queda sin autor", async () => {
    await ajustar(7, "Sin sesión");
    const [movimiento] = await db.select().from(movimientoInventario).where(eq(movimientoInventario.tipo, "ajuste"));
    expect(movimiento?.usuarioId).toBeNull();
  });

  it("exige motivo y no deja nada si falta", async () => {
    expect(await ajustar(7, "   ")).toEqual({ ok: false, motivo: "motivo_requerido" });
    expect(await cantidadEn(e.centroId)).toBe(10);
    expect(await db.select().from(movimientoInventario).where(eq(movimientoInventario.tipo, "ajuste"))).toHaveLength(0);
  });

  it("rechaza dejar menos de lo reservado", async () => {
    await db.update(existencia).set({ reservada: 4 }).where(eq(existencia.sucursalId, e.centroId));
    expect(await ajustar(3, "Merma")).toEqual({ ok: false, motivo: "sin_stock" });
    expect(await ajustar(4, "Merma")).toEqual({ ok: true });
    expect(await cantidadEn(e.centroId)).toBe(4);
  });

  it("rechaza cantidades negativas o con decimales", async () => {
    expect(await ajustar(-1, "x")).toEqual({ ok: false, motivo: "linea_invalida" });
    expect(await ajustar(1.5, "x")).toEqual({ ok: false, motivo: "linea_invalida" });
  });

  it("si el conteo no cambia no deja movimiento", async () => {
    expect(await ajustar(10, "Igual")).toEqual({ ok: false, motivo: "ya_aplicada" });
    expect(await db.select().from(movimientoInventario).where(eq(movimientoInventario.tipo, "ajuste"))).toHaveLength(0);
  });

  it("rechaza un producto que se rastrea por unidad", async () => {
    expect(await ajustar(1, "x", e.centroId, e.equipoId)).toEqual({ ok: false, motivo: "rastreo_incorrecto" });
  });

  it("crea la existencia si la sucursal no tenía el producto", async () => {
    expect(await ajustar(5, "Hallazgo", e.norteId)).toEqual({ ok: true });
    expect(await cantidadEn(e.norteId)).toBe(5);
    expect(await conciliar(db)).toEqual([]);
  });
});
