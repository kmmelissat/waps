export type EstadoDeQuiebre = "sin_historial" | "quebrado" | "reponer_ya" | "por_reponer" | "bien";

export interface EntradaDeQuiebre {
  readonly disponible: number;
  readonly unidadesVendidas: number;
  readonly diasDeVentana: number;
  readonly diasDeHistorial: number;
  readonly diasDeEntregaProveedor: number;
  readonly reserva: number;
  readonly diasDeCobertura: number;
}

export interface EvaluacionDeQuiebre {
  readonly estado: EstadoDeQuiebre;
  readonly diasQueAlcanza: number | null;
  readonly puntoDeReorden: number | null;
  readonly cantidadSugerida: number;
}

const gravedad: Readonly<Record<EstadoDeQuiebre, number>> = { quebrado: 0, reponer_ya: 1, por_reponer: 2, bien: 3, sin_historial: 4 };

/** Quiebres · Ordenar los productos del más urgente al menos urgente */
export function compararQuiebres(a: EvaluacionDeQuiebre, b: EvaluacionDeQuiebre): number {
  const porEstado = gravedad[a.estado] - gravedad[b.estado];
  if (porEstado !== 0) {
    return porEstado;
  }
  return (a.diasQueAlcanza ?? Number.POSITIVE_INFINITY) - (b.diasQueAlcanza ?? Number.POSITIVE_INFINITY) || 0;
}

/** Quiebres · Contar los productos agotados que sí se venden, la cifra que comparten Resumen y Quiebres */
export function contarAgotados(evaluaciones: readonly EvaluacionDeQuiebre[]): number {
  return evaluaciones.filter((evaluacion) => evaluacion.estado === "quebrado").length;
}

function divisionHaciaArriba(numerador: number, denominador: number): number {
  return Math.ceil(numerador / denominador);
}

/** Quiebres · Calcular los días que alcanza el stock, el punto de reorden y cuánto reponer */
export function evaluarQuiebre(entrada: EntradaDeQuiebre): EvaluacionDeQuiebre {
  const diasObservados = Math.min(entrada.diasDeVentana, entrada.diasDeHistorial);
  if (diasObservados <= 0) {
    return { estado: "sin_historial", diasQueAlcanza: null, puntoDeReorden: null, cantidadSugerida: 0 };
  }
  const { unidadesVendidas, disponible, diasDeEntregaProveedor, reserva, diasDeCobertura } = entrada;
  if (unidadesVendidas === 0) {
    return { estado: "bien", diasQueAlcanza: null, puntoDeReorden: reserva, cantidadSugerida: 0 };
  }
  const puntoDeReorden = divisionHaciaArriba(unidadesVendidas * diasDeEntregaProveedor, diasObservados) + reserva;
  const diasQueAlcanza = (disponible * diasObservados) / unidadesVendidas;
  const alcanzaHastaLaEntrega = disponible * diasObservados >= unidadesVendidas * diasDeEntregaProveedor;
  const estado: EstadoDeQuiebre =
    disponible === 0 ? "quebrado" : disponible <= puntoDeReorden ? (alcanzaHastaLaEntrega ? "por_reponer" : "reponer_ya") : "bien";
  const objetivo = Math.max(divisionHaciaArriba(unidadesVendidas * (diasDeEntregaProveedor + diasDeCobertura), diasObservados) + reserva, puntoDeReorden + 1);
  const cantidadSugerida = estado === "bien" ? 0 : Math.max(1, objetivo - disponible);
  return { estado, diasQueAlcanza, puntoDeReorden, cantidadSugerida };
}
