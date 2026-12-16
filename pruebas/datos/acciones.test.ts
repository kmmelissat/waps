import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { consultarExistenciasPermitidas } = await import("@/servidor/acciones/existencias");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  for (const sucursalId of [e.centroId, e.norteId]) {
    await registrarEntradaPorCantidad(db, {
      productoId: e.accesorioId,
      sucursalId,
      cantidad: cantidadPositiva(5),
      costoUnitarioCentavos: centavosNoNegativos(100),
    });
  }
});
afterAll(async () => {
  await conexion.end();
});

describe("acciones y roles", () => {
  it("sin sesión no se puede nada", async () => {
    expect(await consultarExistenciasPermitidas({})).toEqual({ ok: false, error: "sin_sesion" });
  });

  it("el repartidor no ve el inventario", async () => {
    sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [] };
    expect(await consultarExistenciasPermitidas({})).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("una sucursal solo ve lo suyo", async () => {
    sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [e.centroId] };
    const resultado = await consultarExistenciasPermitidas({});
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(new Set(resultado.datos.map((fila) => fila.sucursalId))).toEqual(new Set([e.centroId]));
    }
  });

  it("el dueño ve todas las sucursales", async () => {
    sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
    const resultado = await consultarExistenciasPermitidas({});
    expect(resultado.ok && new Set(resultado.datos.map((fila) => fila.sucursalId)).size).toBe(2);
  });
});
