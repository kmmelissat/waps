import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { SesionUsuario } from "@/servidor/auth";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({}));
vi.mock("@/datos/cliente", () => ({ baseDeDatos: () => ({}) }));

const { definirAccion } = await import("@/servidor/definir-accion");

const sucursalPropia = "sucursal-a";
const sucursalAjena = "sucursal-b";

const accion = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: (entrada) => [entrada.sucursalId],
  entrada: z.object({ sucursalId: z.string() }),
  ejecutar: () => Promise.resolve({ ok: true, datos: "hecho" }),
});

function iniciarSesionComo(rol: SesionUsuario["rol"], sucursalesIds: readonly string[]): void {
  sesion.actual = { id: "u1", nombre: "Prueba", rol, sucursalesIds };
}

beforeEach(() => {
  sesion.actual = null;
});

describe("definirAccion con alcance de sucursal", () => {
  it("sin sesión no ejecuta", async () => {
    expect(await accion({ sucursalId: sucursalPropia })).toEqual({ ok: false, error: "sin_sesion" });
  });

  it("un rol no declarado no ejecuta", async () => {
    iniciarSesionComo("repartidor", [sucursalPropia]);
    expect(await accion({ sucursalId: sucursalPropia })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("una sucursal opera en la suya", async () => {
    iniciarSesionComo("sucursal", [sucursalPropia]);
    expect(await accion({ sucursalId: sucursalPropia })).toEqual({ ok: true, datos: "hecho" });
  });

  it("una sucursal no opera en la de otra", async () => {
    iniciarSesionComo("sucursal", [sucursalPropia]);
    expect(await accion({ sucursalId: sucursalAjena })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("el dueño opera en cualquiera", async () => {
    iniciarSesionComo("dueno", []);
    expect(await accion({ sucursalId: sucursalAjena })).toEqual({ ok: true, datos: "hecho" });
  });

  it("valida la entrada antes de ejecutar", async () => {
    iniciarSesionComo("dueno", []);
    expect(await accion({ sucursalId: 5 })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("si la entrada toca varias sucursales, todas deben ser permitidas", async () => {
    const traslado = definirAccion({
      roles: ["sucursal"],
      sucursales: (entrada) => [entrada.origenId, entrada.destinoId],
      entrada: z.object({ origenId: z.string(), destinoId: z.string() }),
      ejecutar: () => Promise.resolve({ ok: true, datos: null }),
    });
    iniciarSesionComo("sucursal", [sucursalPropia]);
    expect(await traslado({ origenId: sucursalPropia, destinoId: sucursalAjena })).toEqual({ ok: false, error: "no_autorizado" });
  });
});
