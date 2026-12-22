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
export const opcionesDeDiasDeSimulacion: readonly number[] = [30, 90, 180];

export const filtrosDeQuiebres: readonly { readonly clave: "todos" | EstadoDeQuiebre; readonly texto: string }[] = [
  { clave: "todos", texto: "Todos" },
  { clave: "quebrado", texto: textosDeEstadoDeQuiebre.quebrado },
  { clave: "reponer_ya", texto: textosDeEstadoDeQuiebre.reponer_ya },
  { clave: "por_reponer", texto: textosDeEstadoDeQuiebre.por_reponer },
  { clave: "bien", texto: textosDeEstadoDeQuiebre.bien },
  { clave: "sin_historial", texto: textosDeEstadoDeQuiebre.sin_historial },
];

export const textosDeLaPantallaDeQuiebres = {
  titulo: "Quiebres",
  explicacion: "Qué tanto alcanza el stock de cada producto y qué conviene reponer, del más urgente al menos urgente.",
  resumen: "Resumen de quiebres",
  lista: "Productos por reponer",
  sinSucursales: "Tu usuario no tiene sucursales asignadas. Pide al dueño que te asigne una.",
  sinAcceso: "Tu rol no tiene acceso a los quiebres.",
  fallo: "No pudimos leer los quiebres. Intenta de nuevo en un momento.",
  vacioTodos: "No hay productos con existencias para revisar.",
  vacioFiltro: "Ningún producto en este estado",
  sinDatosDeDias: "Sin datos",
  simulacion: "Qué tan bien avisa",
  simulacionExplicacion: "Se vuelve a calcular cada día pasado con lo que se sabía entonces y se compara con lo que ocurrió.",
  simulacionFallo: "No pudimos medir los avisos. Intenta de nuevo en un momento.",
} as const;

export const etiquetasDeCifrasDeQuiebres = {
  disponible: "Disponible",
  alcanza: "Alcanza",
  reorden: "Reordenar en",
  sugerida: "Pedir",
} as const;

export const etiquetasDeAcierto = {
  precision: "De cada 100 avisos, acertó",
  exhaustividad: "De cada 100 quiebres, avisó",
  sinDatos: "Sin datos",
} as const;

export const etiquetasDeSimulacion = {
  aciertos: "Avisó y hacía falta",
  falsasAlarmas: "Falsas alarmas",
  noDetectados: "Quiebres que dejó pasar",
  silenciosCorrectos: "Días sin problema",
} as const;
