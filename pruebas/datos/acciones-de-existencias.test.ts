import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { existencia, movimientoInventario } from "@/datos/esquema";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { ajustarExistencia, trasladarExistencia } = await import("@/servidor/acciones/existencias");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

function como(rol: SesionUsuario["rol"], sucursalesIds: string[] = []) {
  sesion.actual = { id: e.usuarioId, nombre: "U", rol, sucursalesIds };
}

async function cantidadEn(sucursalId: string) {
  const [fila] = await db.select().from(existencia).where(eq(existencia.sucursalId, sucursalId));
  return fila?.cantidad ?? 0;
}

const ajuste = (sucursalId: string, cantidadNueva = 8, motivo = "Conteo") => ({ productoId: e.accesorioId, sucursalId, cantidadNueva, motivo });
const traslado = (origenId: string, destinoId: string, cantidad = 3) => ({ productoId: e.accesorioId, origenId, destinoId, cantidad });

describe("ajustarExistencia", () => {
  it("sin sesión o como repartidor no se puede", async () => {
    expect(await ajustarExistencia(ajuste(e.centroId))).toEqual({ ok: false, error: "sin_sesion" });
    como("repartidor");
    expect(await ajustarExistencia(ajuste(e.centroId))).toEqual({ ok: false, error: "no_autorizado" });
    expect(await cantidadEn(e.centroId)).toBe(10);
  });

  it("el dueño ajusta en cualquier sucursal", async () => {
    como("dueno");
    expect(await ajustarExistencia(ajuste(e.centroId))).toEqual({ ok: true, datos: null });
    expect(await cantidadEn(e.centroId)).toBe(8);
    const [movimiento] = await db.select().from(movimientoInventario).where(eq(movimientoInventario.tipo, "ajuste"));
    expect(movimiento?.usuarioId).toBe(e.usuarioId);
  });

  it("la sucursal ajusta solo en la suya", async () => {
    como("sucursal", [e.centroId]);
    expect(await ajustarExistencia(ajuste(e.norteId))).toEqual({ ok: false, error: "no_autorizado" });
    expect(await ajustarExistencia(ajuste(e.centroId))).toEqual({ ok: true, datos: null });
  });

  it("sin motivo la entrada es inválida y no se mueve nada", async () => {
    como("dueno");
    const resultado = await ajustarExistencia(ajuste(e.centroId, 8, ""));
    expect(resultado).toMatchObject({ ok: false, error: "entrada_invalida" });
    expect(await cantidadEn(e.centroId)).toBe(10);
  });

  it("un rechazo de datos vuelve como rechazado con su motivo", async () => {
    como("dueno");
    expect(await ajustarExistencia(ajuste(e.centroId, 10))).toEqual({ ok: false, error: "rechazado", detalle: "ya_aplicada" });
  });
});

describe("trasladarExistencia", () => {
  it("el repartidor no puede", async () => {
    como("repartidor");
    expect(await trasladarExistencia(traslado(e.centroId, e.norteId))).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("el dueño traslada entre cualquier par y quedan dos movimientos con el mismo traslado", async () => {
    como("dueno");
    expect(await trasladarExistencia(traslado(e.centroId, e.norteId))).toEqual({ ok: true, datos: null });
    expect(await cantidadEn(e.centroId)).toBe(7);
    expect(await cantidadEn(e.norteId)).toBe(3);
    const movimientos = await db.select().from(movimientoInventario);
    const deTraslado = movimientos.filter((m) => m.tipo.startsWith("traslado"));
    expect(deTraslado).toHaveLength(2);
    expect(deTraslado[0]?.trasladoId).toBe(deTraslado[1]?.trasladoId);
    expect(deTraslado.every((m) => m.usuarioId === e.usuarioId)).toBe(true);
  });

  it("la sucursal saca solo de la suya, pero puede enviar a otra", async () => {
    como("sucursal", [e.norteId]);
    expect(await trasladarExistencia(traslado(e.centroId, e.norteId))).toEqual({ ok: false, error: "no_autorizado" });
    expect(await cantidadEn(e.centroId)).toBe(10);
    como("sucursal", [e.centroId]);
    expect(await trasladarExistencia(traslado(e.centroId, e.norteId))).toEqual({ ok: true, datos: null });
  });

  it("rechaza mismo origen y destino, y más de lo disponible", async () => {
    como("dueno");
    expect(await trasladarExistencia(traslado(e.centroId, e.centroId))).toEqual({ ok: false, error: "rechazado", detalle: "mismo_origen_y_destino" });
    expect(await trasladarExistencia(traslado(e.centroId, e.norteId, 11))).toEqual({ ok: false, error: "rechazado", detalle: "sin_stock" });
    expect(await cantidadEn(e.centroId)).toBe(10);
  });
});
