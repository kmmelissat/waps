import { evaluarQuiebre } from "./quiebres";

export interface EntradaDeSimulacion {
  readonly stockPorDia: readonly number[];
  readonly ventasPorDia: readonly number[];
  readonly diasDeVentana: number;
  readonly diasDeEntregaProveedor: number;
  readonly reserva: number;
  readonly diasDeCobertura: number;
}

export interface ResultadoDeSimulacion {
  readonly aciertos: number;
  readonly falsasAlarmas: number;
  readonly noDetectados: number;
  readonly silenciosCorrectos: number;
  readonly diasEvaluados: number;
}

export interface AciertoDeSimulacion {
  readonly precision: number | null;
  readonly exhaustividad: number | null;
}

function razon(parte: number, total: number): number | null {
  return total === 0 ? null : parte / total;
}

/** Quiebres · Medir qué fracción de los avisos acertó y qué fracción de los quiebres avisó */
export function medirAcierto(resultado: ResultadoDeSimulacion): AciertoDeSimulacion {
  return {
    precision: razon(resultado.aciertos, resultado.aciertos + resultado.falsasAlarmas),
    exhaustividad: razon(resultado.aciertos, resultado.aciertos + resultado.noDetectados),
  };
}

function sumar(valores: readonly number[], desde: number, hasta: number): number {
  let total = 0;
  for (let dia = desde; dia < hasta; dia += 1) {
    total += valores[dia] ?? 0;
  }
  return total;
}

function huboQuiebre(stock: readonly number[], desde: number, hasta: number): boolean {
  for (let dia = desde; dia <= hasta; dia += 1) {
    if (stock[dia] === 0) {
      return true;
    }
  }
  return false;
}

/** Quiebres · Simular con el pasado qué habría avisado el cálculo y qué pasó */
export function simularQuiebres(entrada: EntradaDeSimulacion): ResultadoDeSimulacion {
  const { stockPorDia, ventasPorDia, diasDeVentana, diasDeEntregaProveedor, reserva, diasDeCobertura } = entrada;
  if (stockPorDia.length !== ventasPorDia.length) {
    throw new Error("El stock y las ventas deben tener un valor por día.");
  }
  let aciertos = 0;
  let falsasAlarmas = 0;
  let noDetectados = 0;
  let silenciosCorrectos = 0;
  const ultimoDiaEvaluable = stockPorDia.length - 1 - diasDeEntregaProveedor;
  for (let dia = 1; dia <= ultimoDiaEvaluable; dia += 1) {
    const evaluacion = evaluarQuiebre({
      disponible: stockPorDia[dia] ?? 0,
      unidadesVendidas: sumar(ventasPorDia, Math.max(0, dia - diasDeVentana), dia),
      diasDeVentana,
      diasDeHistorial: dia,
      diasDeEntregaProveedor,
      reserva,
      diasDeCobertura,
    });
    if (evaluacion.estado === "sin_historial") {
      continue;
    }
    const avisa = evaluacion.estado === "reponer_ya" || evaluacion.estado === "quebrado";
    const quiebre = huboQuiebre(stockPorDia, dia + 1, dia + diasDeEntregaProveedor);
    if (avisa && quiebre) {
      aciertos += 1;
    } else if (avisa) {
      falsasAlarmas += 1;
    } else if (quiebre) {
      noDetectados += 1;
    } else {
      silenciosCorrectos += 1;
    }
  }
  return { aciertos, falsasAlarmas, noDetectados, silenciosCorrectos, diasEvaluados: aciertos + falsasAlarmas + noDetectados + silenciosCorrectos };
}
