import { and, asc, eq, inArray } from "drizzle-orm";
import { roles, type Rol } from "@/dominio/tipos";
import type { BaseDeDatos, Ejecutor } from "./cliente";
import { sucursal, usuario, usuarioSucursal } from "./esquema";

export interface UsuarioListado {
  readonly id: string;
  readonly nombre: string;
  readonly correo: string;
  readonly rol: Rol;
  readonly activo: boolean;
  readonly sucursales: { readonly id: string; readonly nombre: string }[];
}

export type ResultadoDeUsuario = { readonly ok: true } | { readonly ok: false; readonly motivo: string };

function esClaveRepetida(error: unknown): boolean {
  const codigo = (error as { code?: unknown }).code ?? (error as { cause?: { code?: unknown } }).cause?.code;
  return codigo === "23505";
}

/** Usuarios · Listar a las personas con acceso, con su rol y sus sucursales */
export async function listarUsuariosConAcceso(ejecutor: Ejecutor): Promise<UsuarioListado[]> {
  const filas = await ejecutor
    .select({ id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, activo: usuario.activo })
    .from(usuario)
    .where(inArray(usuario.rol, [...roles]))
    .orderBy(asc(usuario.nombre));
  const asignaciones = await ejecutor
    .select({ usuarioId: usuarioSucursal.usuarioId, id: sucursal.id, nombre: sucursal.nombre })
    .from(usuarioSucursal)
    .innerJoin(sucursal, eq(sucursal.id, usuarioSucursal.sucursalId))
    .orderBy(asc(sucursal.nombre));
  return filas.map((fila) => ({
    ...fila,
    rol: fila.rol as Rol,
    sucursales: asignaciones.filter((a) => a.usuarioId === fila.id).map(({ id, nombre }) => ({ id, nombre })),
  }));
}

/** Usuarios · Crear un usuario con su rol y sucursales */
export async function crearUsuarioConAcceso(
  db: BaseDeDatos,
  datos: { readonly nombre: string; readonly correo: string; readonly rol: Rol; readonly claveHash: string; readonly sucursalesIds: readonly string[] },
): Promise<ResultadoDeUsuario> {
  const correo = datos.correo.trim().toLowerCase();
  const sucursalesIds = datos.rol === "dueno" ? [] : [...new Set(datos.sucursalesIds)];
  if (datos.rol !== "dueno" && sucursalesIds.length === 0) {
    return { ok: false, motivo: "sin_sucursal" };
  }
  try {
    return await db.transaction(async (tx) => {
      if (sucursalesIds.length > 0) {
        const existentes = await tx.select({ id: sucursal.id }).from(sucursal).where(inArray(sucursal.id, sucursalesIds));
        if (existentes.length !== sucursalesIds.length) {
          return { ok: false, motivo: "sucursal_inexistente" };
        }
      }
      const [creado] = await tx
        .insert(usuario)
        .values({ nombre: datos.nombre.trim(), correo, claveHash: datos.claveHash, rol: datos.rol })
        .returning({ id: usuario.id });
      if (creado === undefined) {
        throw new Error("No se creó el usuario");
      }
      if (sucursalesIds.length > 0) {
        await tx.insert(usuarioSucursal).values(sucursalesIds.map((sucursalId) => ({ usuarioId: creado.id, sucursalId })));
      }
      return { ok: true };
    });
  } catch (error) {
    if (esClaveRepetida(error)) {
      return { ok: false, motivo: "correo_repetido" };
    }
    throw error;
  }
}

/** Usuarios · Activar o desactivar a un usuario sin dejar al comercio sin dueño activo */
export async function cambiarActivoDeUsuarioConAcceso(db: BaseDeDatos, usuarioId: string, activo: boolean): Promise<ResultadoDeUsuario> {
  return db.transaction(async (tx) => {
    const duenos = await tx.select({ id: usuario.id }).from(usuario).where(and(eq(usuario.rol, "dueno"), eq(usuario.activo, true))).for("update");
    const [objetivo] = await tx.select({ rol: usuario.rol }).from(usuario).where(and(eq(usuario.id, usuarioId), inArray(usuario.rol, [...roles])));
    if (objetivo === undefined) {
      return { ok: false, motivo: "no_existe" };
    }
    if (!activo && objetivo.rol === "dueno" && duenos.length === 1 && duenos[0]?.id === usuarioId) {
      return { ok: false, motivo: "ultimo_dueno" };
    }
    await tx.update(usuario).set({ activo }).where(eq(usuario.id, usuarioId));
    return { ok: true };
  });
}

/** Usuarios · Saber si un usuario sigue activo */
export async function usuarioEstaActivo(ejecutor: Ejecutor, usuarioId: string): Promise<boolean> {
  const [fila] = await ejecutor.select({ activo: usuario.activo }).from(usuario).where(eq(usuario.id, usuarioId));
  return fila?.activo === true;
}

/** Usuarios · Leer la clave cifrada de un usuario para verificar la actual */
export async function leerClaveCifrada(ejecutor: Ejecutor, usuarioId: string): Promise<string | null> {
  const [fila] = await ejecutor.select({ claveHash: usuario.claveHash }).from(usuario).where(eq(usuario.id, usuarioId));
  return fila?.claveHash ?? null;
}

/** Usuarios · Guardar la clave nueva de un usuario */
export async function guardarClaveCifrada(ejecutor: Ejecutor, usuarioId: string, claveHash: string): Promise<void> {
  await ejecutor.update(usuario).set({ claveHash }).where(eq(usuario.id, usuarioId));
}

export interface UsuarioConClave {
  readonly id: string;
  readonly nombre: string;
  readonly rol: Rol;
  readonly claveHash: string;
  readonly activo: boolean;
  readonly sucursalesIds: string[];
}

export async function buscarUsuarioPorCorreo(ejecutor: Ejecutor, correo: string): Promise<UsuarioConClave | null> {
  const [fila] = await ejecutor.select().from(usuario).where(eq(usuario.correo, correo.trim().toLowerCase()));
  if (fila === undefined) {
    return null;
  }
  const sucursales = await ejecutor
    .select({ sucursalId: usuarioSucursal.sucursalId })
    .from(usuarioSucursal)
    .where(eq(usuarioSucursal.usuarioId, fila.id));
  return {
    id: fila.id,
    nombre: fila.nombre,
    rol: fila.rol as Rol,
    claveHash: fila.claveHash,
    activo: fila.activo,
    sucursalesIds: sucursales.map((s) => s.sucursalId),
  };
}
