import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { textosDeEstadoDeQuiebre } from "@/config/quiebres";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { quiebresDelPanel, simulacionDeQuiebres } = await import("@/servidor/acciones/quiebres");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(5), costoUnitarioCentavos: centavosNoNegativos(100) });
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.norteId, cantidad: cantidadPositiva(3), costoUnitarioCentavos: centavosNoNegativos(100) });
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

describe("quiebres del panel", () => {
  it("sin sesión o como repartidor no se ve nada", async () => {
    expect(await quiebresDelPanel({})).toEqual({ ok: false, error: "sin_sesion" });
    sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [] };
    expect(await quiebresDelPanel({})).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("el dueño ve todas las sucursales y el estado sale con el texto de la configuración", async () => {
    comoDueno();
    const resultado = await quiebresDelPanel({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.filas.filter((fila) => fila.productoId === e.accesorioId).map((fila) => fila.sucursalId).sort()).toEqual([e.centroId, e.norteId].sort());
    const fila = resultado.datos.filas.find((f) => f.sucursalId === e.centroId);
    expect(fila).toMatchObject({ productoId: e.accesorioId, disponible: 5, estado: "sin_historial", estadoTexto: textosDeEstadoDeQuiebre.sin_historial, diasQueAlcanza: null });
  });

  it("la sucursal solo ve las suyas", async () => {
    comoSucursal(e.centroId);
    const resultado = await quiebresDelPanel({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.filas.length).toBeGreaterThan(0);
    expect(resultado.datos.filas.every((fila) => fila.sucursalId === e.centroId)).toBe(true);
  });

  it("una sucursal no puede pedir la de otra", async () => {
    comoSucursal(e.centroId);
    expect(await quiebresDelPanel({ sucursalId: e.norteId })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("el dueño puede filtrar por una sucursal", async () => {
    comoDueno();
    const resultado = await quiebresDelPanel({ sucursalId: e.norteId });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.filas.every((fila) => fila.sucursalId === e.norteId)).toBe(true);
  });
});

describe("simulación de quiebres", () => {
  it("solo la ve el dueño", async () => {
    expect(await simulacionDeQuiebres({})).toEqual({ ok: false, error: "sin_sesion" });
    comoSucursal(e.centroId);
    expect(await simulacionDeQuiebres({})).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("rechaza una ventana fuera de rango", async () => {
    comoDueno();
    const resultado = await simulacionDeQuiebres({ dias: 0 });
    expect(resultado).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("con poco historial devuelve totales en cero y una frase de lectura", async () => {
    comoDueno();
    const resultado = await simulacionDeQuiebres({ dias: 30 });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.totales).toMatchObject({ aciertos: 0, falsasAlarmas: 0, noDetectados: 0 });
    expect(resultado.datos.lectura.length).toBeGreaterThan(0);
  });
});
