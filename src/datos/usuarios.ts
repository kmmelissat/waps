import { eq } from "drizzle-orm";
import type { Rol } from "@/dominio/tipos";
import type { Ejecutor } from "./cliente";
import { usuario, usuarioSucursal } from "./esquema";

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
