import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { historialDelPanel } = await import("@/servidor/acciones/historial");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(5), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

describe("historial del panel", () => {
  it("sin sesión no se ve y la sucursal ni el repartidor lo ven", async () => {
    expect(await historialDelPanel({})).toEqual({ ok: false, error: "sin_sesion" });
    sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [e.centroId] };
    expect(await historialDelPanel({})).toEqual({ ok: false, error: "no_autorizado" });
    sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [] };
    expect(await historialDelPanel({})).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("el dueño ve los movimientos con las listas para filtrar", async () => {
    sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
    const respuesta = await historialDelPanel({});
    expect(respuesta.ok).toBe(true);
    if (respuesta.ok) {
      expect(respuesta.datos.filas).toHaveLength(1);
      expect(respuesta.datos.filas[0]?.tipo).toBe("entrada");
      expect(respuesta.datos.sucursales.length).toBe(2);
      expect(respuesta.datos.usuarios.length).toBeGreaterThan(0);
    }
  });

  it("rechaza una fecha mal escrita", async () => {
    sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
    expect((await historialDelPanel({ desde: "ayer" })).ok).toBe(false);
  });
});
