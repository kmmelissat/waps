import type { Rol } from "./tipos";

export interface UsuarioConAlcance {
  readonly rol: Rol;
  readonly sucursalesIds: readonly string[];
}

/** Acceso · Saber si una persona puede operar en una sucursal */
export function puedeOperarEnSucursal(usuario: UsuarioConAlcance, sucursalId: string): boolean {
  switch (usuario.rol) {
    case "dueno":
      return true;
    case "sucursal":
      return usuario.sucursalesIds.includes(sucursalId);
    case "repartidor":
      return false;
  }
}
