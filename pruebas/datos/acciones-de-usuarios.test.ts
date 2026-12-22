import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { usuario, usuarioSucursal } from "@/datos/esquema";
import { buscarUsuarioPorCorreo, usuarioEstaActivo } from "@/datos/usuarios";
import type { SesionUsuario } from "@/servidor/auth";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { listarUsuarios, crearUsuario, cambiarActivoDeUsuario, cambiarMiClave } = await import("@/servidor/acciones/usuarios");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await db.update(usuario).set({ claveHash: bcrypt.hashSync("clave-vieja-1", 4) }).where(eq(usuario.id, e.usuarioId));
  sesion.actual = null;
});
afterAll(async () => {
  await conexion.end();
});

const comoDueno = () => {
  sesion.actual = { id: e.usuarioId, nombre: "Prueba", rol: "dueno", sucursalesIds: [] };
};
const comoSucursal = () => {
  sesion.actual = { id: e.usuarioId, nombre: "Prueba", rol: "sucursal", sucursalesIds: [e.centroId] };
};

const nuevo = (cambios: Record<string, unknown> = {}) => ({
  nombre: "Rosa Mejía",
  correo: "Rosa@Ejemplo.test",
  rol: "sucursal",
  clave: "clave-segura-1",
  sucursalesIds: [e.centroId],
  ...cambios,
});

describe("crear usuarios", () => {
  it("el dueño crea un usuario con rol y sucursal, con la clave guardada cifrada", async () => {
    comoDueno();
    const r = await crearUsuario(nuevo());
    expect(r.ok).toBe(true);
    const guardado = await buscarUsuarioPorCorreo(db, "rosa@ejemplo.test");
    expect(guardado).toMatchObject({ nombre: "Rosa Mejía", rol: "sucursal", activo: true, sucursalesIds: [e.centroId] });
    expect(guardado?.claveHash).not.toContain("clave-segura-1");
    expect(await bcrypt.compare("clave-segura-1", guardado?.claveHash ?? "")).toBe(true);
  });

  it("quien no es dueño no puede crear ni listar ni desactivar", async () => {
    comoSucursal();
    expect(await crearUsuario(nuevo())).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await listarUsuarios({})).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await cambiarActivoDeUsuario({ usuarioId: e.usuarioId, activo: false })).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await buscarUsuarioPorCorreo(db, "rosa@ejemplo.test")).toBeNull();
  });

  it("sin sesión no hace nada", async () => {
    expect(await crearUsuario(nuevo())).toMatchObject({ ok: false, error: "sin_sesion" });
  });

  it("rechaza correo repetido sin importar mayúsculas", async () => {
    comoDueno();
    expect((await crearUsuario(nuevo())).ok).toBe(true);
    expect(await crearUsuario(nuevo({ correo: "rosa@ejemplo.test" }))).toMatchObject({ ok: false, error: "rechazado" });
  });

  it("sucursal y repartidor exigen al menos una sucursal; el dueño no lleva sucursales", async () => {
    comoDueno();
    expect(await crearUsuario(nuevo({ sucursalesIds: [] }))).toMatchObject({ ok: false, error: "rechazado" });
    expect(await crearUsuario(nuevo({ rol: "repartidor", sucursalesIds: [] }))).toMatchObject({ ok: false, error: "rechazado" });
    const dueno = await crearUsuario(nuevo({ rol: "dueno", sucursalesIds: [e.centroId], correo: "otro@ejemplo.test" }));
    expect(dueno.ok).toBe(true);
    const filas = await db.select().from(usuarioSucursal);
    expect(filas).toHaveLength(0);
  });

  it("rechaza una sucursal que no existe y roles que no se pueden asignar", async () => {
    comoDueno();
    expect(await crearUsuario(nuevo({ sucursalesIds: ["00000000-0000-4000-8000-000000000000"] }))).toMatchObject({ ok: false, error: "rechazado" });
    expect(await crearUsuario(nuevo({ rol: "agente" }))).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("rechaza claves cortas", async () => {
    comoDueno();
    expect(await crearUsuario(nuevo({ clave: "corta" }))).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("no deja crear dos veces el mismo usuario a la vez sin dejar sucursales huérfanas", async () => {
    comoDueno();
    const resultados = await Promise.all([crearUsuario(nuevo()), crearUsuario(nuevo())]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.select().from(usuarioSucursal)).toHaveLength(1);
  });
});

describe("listar y desactivar", () => {
  it("lista usuarios con rol, sucursales y estado, sin la clave", async () => {
    comoDueno();
    await crearUsuario(nuevo());
    const r = await listarUsuarios({});
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rosa = r.datos.usuarios.find((u) => u.correo === "rosa@ejemplo.test");
    expect(rosa).toMatchObject({ rol: "sucursal", activo: true, sucursales: [{ id: e.centroId }] });
    expect(JSON.stringify(r.datos)).not.toContain("claveHash");
    expect(r.datos.sucursales.map((s) => s.id).sort()).toEqual([e.centroId, e.norteId].sort());
  });

  it("desactiva y reactiva; el usuario desactivado deja de estar activo", async () => {
    comoDueno();
    await crearUsuario(nuevo());
    const rosa = await buscarUsuarioPorCorreo(db, "rosa@ejemplo.test");
    expect(await usuarioEstaActivo(db, rosa?.id ?? "")).toBe(true);
    expect((await cambiarActivoDeUsuario({ usuarioId: rosa?.id, activo: false })).ok).toBe(true);
    expect(await usuarioEstaActivo(db, rosa?.id ?? "")).toBe(false);
    expect((await cambiarActivoDeUsuario({ usuarioId: rosa?.id, activo: true })).ok).toBe(true);
    expect(await usuarioEstaActivo(db, rosa?.id ?? "")).toBe(true);
  });

  it("el dueño no se desactiva a sí mismo", async () => {
    comoDueno();
    expect(await cambiarActivoDeUsuario({ usuarioId: e.usuarioId, activo: false })).toMatchObject({ ok: false, error: "rechazado" });
    expect(await usuarioEstaActivo(db, e.usuarioId)).toBe(true);
  });

  it("nunca queda el comercio sin un dueño activo", async () => {
    comoDueno();
    await crearUsuario(nuevo({ rol: "dueno", sucursalesIds: [], correo: "segundo@ejemplo.test" }));
    const segundo = await buscarUsuarioPorCorreo(db, "segundo@ejemplo.test");
    expect((await cambiarActivoDeUsuario({ usuarioId: segundo?.id, activo: false })).ok).toBe(true);
    await db.update(usuario).set({ activo: true }).where(eq(usuario.id, segundo?.id ?? ""));
    sesion.actual = { id: segundo?.id ?? "", nombre: "Segundo", rol: "dueno", sucursalesIds: [] };
    expect((await cambiarActivoDeUsuario({ usuarioId: e.usuarioId, activo: false })).ok).toBe(true);
    expect(await cambiarActivoDeUsuario({ usuarioId: segundo?.id, activo: false })).toMatchObject({ ok: false, error: "rechazado" });
  });

  it("un usuario que no existe se rechaza", async () => {
    comoDueno();
    expect(await cambiarActivoDeUsuario({ usuarioId: "00000000-0000-4000-8000-000000000000", activo: false })).toMatchObject({ ok: false, error: "rechazado" });
  });
});

describe("cambiar mi clave", () => {
  it("cualquier rol cambia la suya con la actual", async () => {
    comoSucursal();
    const r = await cambiarMiClave({ claveActual: "clave-vieja-1", claveNueva: "clave-nueva-22" });
    expect(r.ok).toBe(true);
    const fila = await buscarUsuarioPorCorreo(db, "prueba@ejemplo.test");
    expect(await bcrypt.compare("clave-nueva-22", fila?.claveHash ?? "")).toBe(true);
  });

  it("rechaza si la clave actual no coincide y no cambia nada", async () => {
    comoDueno();
    const r = await cambiarMiClave({ claveActual: "otra-cosa-123", claveNueva: "clave-nueva-22" });
    expect(r).toMatchObject({ ok: false, error: "rechazado" });
    const fila = await buscarUsuarioPorCorreo(db, "prueba@ejemplo.test");
    expect(await bcrypt.compare("clave-vieja-1", fila?.claveHash ?? "")).toBe(true);
  });

  it("rechaza una clave nueva corta o igual a la actual", async () => {
    comoDueno();
    expect(await cambiarMiClave({ claveActual: "clave-vieja-1", claveNueva: "corta" })).toMatchObject({ ok: false, error: "entrada_invalida" });
    expect(await cambiarMiClave({ claveActual: "clave-vieja-1", claveNueva: "clave-vieja-1" })).toMatchObject({ ok: false, error: "rechazado" });
  });

  it("solo cambia la clave de quien tiene la sesión", async () => {
    comoDueno();
    await crearUsuario(nuevo());
    await cambiarMiClave({ claveActual: "clave-vieja-1", claveNueva: "clave-nueva-22" });
    const rosa = await buscarUsuarioPorCorreo(db, "rosa@ejemplo.test");
    expect(await bcrypt.compare("clave-segura-1", rosa?.claveHash ?? "")).toBe(true);
  });

  it("sin sesión no cambia nada", async () => {
    expect(await cambiarMiClave({ claveActual: "clave-vieja-1", claveNueva: "clave-nueva-22" })).toMatchObject({ ok: false, error: "sin_sesion" });
  });
});
