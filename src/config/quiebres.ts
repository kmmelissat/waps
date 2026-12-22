import type { EstadoDeQuiebre } from "@/dominio/quiebres";

export const textosDeEstadoDeQuiebre: Readonly<Record<EstadoDeQuiebre, string>> = {
  sin_historial: "Sin historial",
  quebrado: "Agotado",
  reponer_ya: "Reponer ya",
  por_reponer: "Por reponer",
  bien: "Bien",
};

export const diasDeSimulacionPorDefecto = 90;
export const diasMaximosDeSimulacion = 365;
