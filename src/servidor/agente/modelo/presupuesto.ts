export interface ReservaDeGasto {
  readonly liquidar: (costoRealEnMicrodolares: number) => Promise<void>;
}

export interface PresupuestoDeGasto {
  readonly reservar: (microdolares: number) => Promise<ReservaDeGasto | null>;
}

export interface PresupuestoEnMemoria extends PresupuestoDeGasto {
  readonly gastado: () => number;
  readonly reservado: () => number;
}

/** Agente · Presupuesto de gasto en memoria con la misma interfaz que usará la base */
export function crearPresupuestoEnMemoria(saldo: number): PresupuestoEnMemoria {
  let gastado = 0;
  let reservado = 0;
  return {
    gastado: () => gastado,
    reservado: () => reservado,
    reservar: (microdolares) => {
      if (!Number.isFinite(microdolares) || microdolares < 0 || microdolares > saldo - gastado - reservado) {
        return Promise.resolve(null);
      }
      reservado += microdolares;
      let liquidada = false;
      return Promise.resolve({
        liquidar: (costoReal) => {
          if (!liquidada) {
            liquidada = true;
            reservado -= microdolares;
            gastado += costoReal;
          }
          return Promise.resolve();
        },
      });
    },
  };
}
