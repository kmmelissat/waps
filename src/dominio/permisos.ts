import type { Rol } from "./tipos";

export interface UsuarioConAlcance {
  readonly rol: Rol;
  readonly sucursalesIds: readonly string[];
}

export interface ReglasDeCambioDePedido {
  readonly cancelado: string;
  readonly cancelablesPorSucursal: readonly string[];
}

/** Acceso · Saber desde qué estados puede una persona llevar un pedido a otro estado */
export function estadosDeOrigenPermitidos(
  rol: Rol,
  destino: string,
  reglas: ReglasDeCambioDePedido,
): "cualquiera" | readonly string[] {
  switch (rol) {
    case "dueno":
      return "cualquiera";
    case "sucursal":
      return destino === reglas.cancelado ? reglas.cancelablesPorSucursal : "cualquiera";
    case "repartidor":
      return [];
  }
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
