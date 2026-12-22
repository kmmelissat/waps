import type { MaquinaEstados } from "./maquina-estados";
import type { Rol } from "./tipos";

export interface UsuarioConAlcance {
  readonly rol: Rol;
  readonly sucursalesIds: readonly string[];
}

export interface ReglasDeCambioDePedido {
  readonly cancelado: string;
  readonly cancelablesPorSucursal: readonly string[];
  readonly exigenMotivo: readonly string[];
}

export interface AccionOfrecida {
  readonly a: string;
  readonly motivo: "sin" | "opcional" | "obligatorio";
}

/** Acceso · Saber qué cambios de estado ofrecer a una persona y si piden motivo */
export function accionesOfrecidas(
  rol: Rol,
  estado: string,
  maquina: MaquinaEstados,
  reglas: ReglasDeCambioDePedido,
): AccionOfrecida[] {
  return (maquina.transiciones[estado] ?? []).flatMap((destino): AccionOfrecida[] => {
    const origenes = estadosDeOrigenPermitidos(rol, destino, reglas);
    if (origenes !== "cualquiera" && !origenes.includes(estado)) {
      return [];
    }
    if (destino !== reglas.cancelado) {
      return [{ a: destino, motivo: "sin" }];
    }
    return [{ a: destino, motivo: reglas.exigenMotivo.includes(estado) ? "obligatorio" : "opcional" }];
  });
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

/** Acceso · Saber si una persona puede ver las propuestas del agente */
export function puedeVerPropuestas(rol: Rol): boolean {
  return rol === "dueno";
}

/** Acceso · Saber si una persona puede aprobar o rechazar propuestas del agente */
export function puedeDecidirPropuestas(rol: Rol): boolean {
  return rol === "dueno";
}

/** Acceso · Saber si una persona puede recibir o cancelar órdenes de compra */
export function puedeGestionarOrdenesDeCompra(rol: Rol): boolean {
  return rol === "dueno";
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
