import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { configuracionDemoEnLaNube } from "@/config/demo-en-la-nube";
import { sql } from "drizzle-orm";
import type { SesionUsuario } from "@/servidor/auth";
import { cargarSemilla } from "../../scripts/cargar-semilla";
import { conectarBasePrueba, limpiarBase } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { resumenDelPanel } = await import("@/servidor/acciones/panel");
const { quiebresDelPanel } = await import("@/servidor/acciones/quiebres");
const { db, sql: conexion } = conectarBasePrueba();

beforeAll(async () => {
  await limpiarBase(db);
  await cargarSemilla(db, configuracionDemoEnLaNube);
  const [persona] = await db.execute<{ id: string }>(sql`select id from usuario limit 1`);
  sesion.actual = { id: persona?.id ?? "", nombre: "Dueña", rol: "dueno", sucursalesIds: [] };
}, 120_000);
afterAll(async () => {
  await conexion.end();
});

describe("agotados en Resumen y en Quiebres", () => {
  it("la cifra del Resumen es la misma que la tarjeta Agotado de Quiebres", async () => {
    const resumen = await resumenDelPanel({});
    const quiebres = await quiebresDelPanel({});
    expect(resumen.ok && quiebres.ok).toBe(true);
    if (!resumen.ok || !quiebres.ok) return;
    const agotadosEnQuiebres = quiebres.datos.filas.filter((fila) => fila.estado === "quebrado").length;
    expect(agotadosEnQuiebres).toBeGreaterThan(0);
    expect(resumen.datos.agotados).toBe(agotadosEnQuiebres);
  });
});
