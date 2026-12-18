export type MotivoDeRechazo =
  | "sin_stock"
  | "no_disponible"
  | "no_encontrado"
  | "transicion_no_permitida"
  | "reserva_no_vigente"
  | "pedido_vacio"
  | "linea_invalida"
  | "identificador_invalido"
  | "rastreo_incorrecto"
  | "mismo_origen_y_destino"
  | "sin_permiso"
  | "motivo_requerido";

export type Rechazo = { readonly ok: false; readonly motivo: MotivoDeRechazo };

export function rechazo(motivo: MotivoDeRechazo): Rechazo {
  return { ok: false, motivo };
}
