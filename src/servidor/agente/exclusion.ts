export type ResultadoDeExclusion<T> = { readonly ocupada: true } | { readonly ocupada: false; readonly resultado: T };

export interface Exclusion {
  intentar<T>(trabajo: () => Promise<T>): Promise<ResultadoDeExclusion<T>>;
}

/** Agente · Dejar que un solo trabajo corra a la vez en este proceso; uno colgado suelta el turno al vencer su vigencia */
export function crearExclusion({ vigenciaMs, ahora = Date.now }: { readonly vigenciaMs: number; readonly ahora?: () => number }): Exclusion {
  let desde: number | null = null;
  return {
    async intentar<T>(trabajo: () => Promise<T>): Promise<ResultadoDeExclusion<T>> {
      if (desde !== null && ahora() - desde <= vigenciaMs) {
        return { ocupada: true };
      }
      const turno = ahora();
      desde = turno;
      try {
        return { ocupada: false, resultado: await trabajo() };
      } finally {
        if (desde === turno) {
          desde = null;
        }
      }
    },
  };
}
