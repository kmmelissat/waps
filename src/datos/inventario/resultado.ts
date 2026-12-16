export type MotivoDeRechazo =
  | "sin_stock"
  | "no_disponible"
  | "no_encontrado"
  | "transicion_no_permitida"
  | "reserva_no_vigente";

export type Rechazo = { readonly ok: false; readonly motivo: MotivoDeRechazo };

export function rechazo(motivo: MotivoDeRechazo): Rechazo {
  return { ok: false, motivo };
}
