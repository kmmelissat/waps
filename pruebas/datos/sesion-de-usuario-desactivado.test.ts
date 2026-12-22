import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { usuario } from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const dentro = vi.hoisted(() => ({ usuarioId: "" }));

vi.mock("@/servidor/auth", () => ({
  auth: () => Promise.resolve({ usuario: { id: dentro.usuarioId, nombre: "Prueba", rol: "dueno", sucursalesIds: [] } }),
}));

const { sesionActual } = await import("@/servidor/sesion");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  dentro.usuarioId = e.usuarioId;
});
afterAll(async () => {
  await conexion.end();
});

describe("sesión de un usuario desactivado", () => {
  it("mientras está activo, la sesión sigue valiendo", async () => {
    expect(await sesionActual()).toMatchObject({ id: e.usuarioId, rol: "dueno" });
  });

  it("al desactivarlo, su sesión abierta deja de valer sin esperar a que venza", async () => {
    await db.update(usuario).set({ activo: false }).where(eq(usuario.id, e.usuarioId));
    expect(await sesionActual()).toBeNull();
  });

  it("si el usuario ya no existe, tampoco vale", async () => {
    dentro.usuarioId = "00000000-0000-4000-8000-000000000000";
    expect(await sesionActual()).toBeNull();
  });
});
