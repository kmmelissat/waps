import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { simularQuiebres, type EntradaDeSimulacion } from "@/dominio/simulacion-de-quiebres";

const ajustes = { diasDeVentana: 3, diasDeEntregaProveedor: 2, reserva: 0, diasDeCobertura: 0 };

function entrada(stockPorDia: readonly number[], ventasPorDia: readonly number[]): EntradaDeSimulacion {
  return { ...ajustes, stockPorDia, ventasPorDia };
}

describe("simular quiebres con el pasado", () => {
  it("vende 1 al día desde 5: avisa a tiempo el día 4 y no avisa el día 3", () => {
    const resultado = simularQuiebres(entrada([5, 4, 3, 2, 1, 0, 0], [1, 1, 1, 1, 1, 0, 0]));
    expect(resultado).toEqual({ aciertos: 1, falsasAlarmas: 0, noDetectados: 1, silenciosCorrectos: 2, diasEvaluados: 4 });
  });

  it("una racha de ventas que se corta avisa de un quiebre que no llega: falsa alarma", () => {
    const resultado = simularQuiebres(entrada([10, 7, 4, 4, 4, 4, 4], [3, 3, 0, 0, 0, 0, 0]));
    expect(resultado).toEqual({ aciertos: 0, falsasAlarmas: 1, noDetectados: 0, silenciosCorrectos: 3, diasEvaluados: 4 });
  });

  it("el primer día no tiene historial y los últimos no tienen el horizonte completo: no se evalúan", () => {
    expect(simularQuiebres(entrada([5], [0])).diasEvaluados).toBe(0);
    expect(simularQuiebres(entrada([5, 5], [0, 0])).diasEvaluados).toBe(0);
    expect(simularQuiebres(entrada([5, 5, 5], [0, 0, 0])).diasEvaluados).toBe(0);
    expect(simularQuiebres(entrada([5, 5, 5, 5], [0, 0, 0, 0])).diasEvaluados).toBe(1);
  });

  it("rechaza series de distinto largo", () => {
    expect(() => simularQuiebres(entrada([5, 4], [1]))).toThrow();
  });

  it("cada día evaluado cae en una sola categoría", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 1, maxLength: 60 }),
        fc.integer({ min: 0, max: 80 }),
        (ventas, inicial) => {
          const stock: number[] = [];
          const vendidas: number[] = [];
          let actual = inicial;
          for (const pedido of ventas) {
            const vendida = Math.min(pedido, actual);
            stock.push(actual);
            vendidas.push(vendida);
            actual -= vendida;
          }
          const r = simularQuiebres(entrada(stock, vendidas));
          return r.aciertos + r.falsasAlarmas + r.noDetectados + r.silenciosCorrectos === r.diasEvaluados;
        },
      ),
    );
  });
});
