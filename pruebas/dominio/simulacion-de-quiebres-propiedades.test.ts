import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { medirAcierto, simularQuiebres, type EntradaDeSimulacion } from "@/dominio/simulacion-de-quiebres";

interface Historial {
  readonly stockPorDia: number[];
  readonly ventasPorDia: number[];
}

const pedidosPorDia = fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 0, maxLength: 60 });
const ajustes = fc.record({
  diasDeVentana: fc.integer({ min: 1, max: 14 }),
  diasDeEntregaProveedor: fc.integer({ min: 0, max: 10 }),
  reserva: fc.integer({ min: 0, max: 5 }),
  diasDeCobertura: fc.integer({ min: 0, max: 14 }),
});
const historiales = fc.record({ pedidos: pedidosPorDia, inicial: fc.integer({ min: 0, max: 80 }) });

function construir(pedidos: readonly number[], inicial: number): Historial {
  const stockPorDia: number[] = [];
  const ventasPorDia: number[] = [];
  let actual = inicial;
  for (const pedido of pedidos) {
    const vendida = Math.min(pedido, actual);
    stockPorDia.push(actual);
    ventasPorDia.push(vendida);
    actual -= vendida;
  }
  return { stockPorDia, ventasPorDia };
}

const casos = fc.tuple(ajustes, historiales).map(([a, h]): EntradaDeSimulacion => ({ ...a, ...construir(h.pedidos, h.inicial) }));

describe("simulación de quiebres: propiedades", () => {
  it("evalúa exactamente los días con historial y con el horizonte del proveedor completo", () => {
    fc.assert(
      fc.property(casos, (entrada) => {
        const esperados = Math.max(0, entrada.stockPorDia.length - 1 - entrada.diasDeEntregaProveedor);
        expect(simularQuiebres(entrada).diasEvaluados).toBe(esperados);
      }),
    );
  });

  it("los quiebres reales (acertados o no) no dependen del cálculo ni de la reserva", () => {
    fc.assert(
      fc.property(casos, fc.integer({ min: 0, max: 20 }), (entrada, reserva) => {
        const a = simularQuiebres(entrada);
        const b = simularQuiebres({ ...entrada, reserva });
        expect(a.aciertos + a.noDetectados).toBe(b.aciertos + b.noDetectados);
        expect(a.falsasAlarmas + a.silenciosCorrectos).toBe(b.falsasAlarmas + b.silenciosCorrectos);
      }),
    );
  });

  it("más reserva nunca reduce los avisos ni los aciertos", () => {
    fc.assert(
      fc.property(casos, fc.integer({ min: 0, max: 20 }), (entrada, extra) => {
        const base = simularQuiebres(entrada);
        const mas = simularQuiebres({ ...entrada, reserva: entrada.reserva + extra });
        expect(mas.aciertos + mas.falsasAlarmas).toBeGreaterThanOrEqual(base.aciertos + base.falsasAlarmas);
        expect(mas.aciertos).toBeGreaterThanOrEqual(base.aciertos);
        expect(mas.noDetectados).toBeLessThanOrEqual(base.noDetectados);
      }),
    );
  });

  it("los días de cobertura solo cambian cuánto se repone, no cuándo se avisa", () => {
    fc.assert(
      fc.property(casos, fc.integer({ min: 0, max: 30 }), (entrada, diasDeCobertura) => {
        expect(simularQuiebres({ ...entrada, diasDeCobertura })).toEqual(simularQuiebres(entrada));
      }),
    );
  });

  it("si el stock nunca llega a cero, no hay aciertos ni quiebres dejados pasar", () => {
    fc.assert(
      fc.property(ajustes, pedidosPorDia, (a, pedidos) => {
        const total = pedidos.reduce((suma, pedido) => suma + pedido, 0);
        const r = simularQuiebres({ ...a, ...construir(pedidos, total + 1) });
        expect(r.aciertos).toBe(0);
        expect(r.noDetectados).toBe(0);
      }),
    );
  });

  it("sin ventas nunca avisa", () => {
    fc.assert(
      fc.property(ajustes, fc.integer({ min: 0, max: 60 }), fc.integer({ min: 0, max: 50 }), (a, largo, inicial) => {
        const r = simularQuiebres({ ...a, stockPorDia: new Array<number>(largo).fill(inicial), ventasPorDia: new Array<number>(largo).fill(0) });
        expect(r.aciertos + r.falsasAlarmas).toBe(0);
      }),
    );
  });

  it("repetir la simulación da lo mismo y no modifica las series", () => {
    fc.assert(
      fc.property(casos, (entrada) => {
        const copia = { stock: [...entrada.stockPorDia], ventas: [...entrada.ventasPorDia] };
        expect(simularQuiebres(entrada)).toEqual(simularQuiebres(entrada));
        expect(entrada.stockPorDia).toEqual(copia.stock);
        expect(entrada.ventasPorDia).toEqual(copia.ventas);
      }),
    );
  });
});

describe("medir el acierto de la simulación", () => {
  const resultados = fc
    .record({
      aciertos: fc.nat({ max: 500 }),
      falsasAlarmas: fc.nat({ max: 500 }),
      noDetectados: fc.nat({ max: 500 }),
      silenciosCorrectos: fc.nat({ max: 500 }),
    })
    .map((r) => ({ ...r, diasEvaluados: r.aciertos + r.falsasAlarmas + r.noDetectados + r.silenciosCorrectos }));

  it("cada medida está entre 0 y 1, o es nula solo cuando no hay con qué medirla", () => {
    fc.assert(
      fc.property(resultados, (r) => {
        const { precision, exhaustividad } = medirAcierto(r);
        if (r.aciertos + r.falsasAlarmas === 0) {
          expect(precision).toBeNull();
        } else {
          expect(precision).toBeGreaterThanOrEqual(0);
          expect(precision).toBeLessThanOrEqual(1);
        }
        if (r.aciertos + r.noDetectados === 0) {
          expect(exhaustividad).toBeNull();
        } else {
          expect(exhaustividad).toBeGreaterThanOrEqual(0);
          expect(exhaustividad).toBeLessThanOrEqual(1);
        }
      }),
    );
  });

  it("es 1 sin falsas alarmas ni quiebres dejados pasar, y 0 sin aciertos", () => {
    fc.assert(
      fc.property(resultados, (r) => {
        const perfecto = medirAcierto({ ...r, falsasAlarmas: 0, noDetectados: 0 });
        expect(perfecto.precision ?? 1).toBe(1);
        expect(perfecto.exhaustividad ?? 1).toBe(1);
        const sinAciertos = medirAcierto({ ...r, aciertos: 0 });
        expect(sinAciertos.precision ?? 0).toBe(0);
        expect(sinAciertos.exhaustividad ?? 0).toBe(0);
      }),
    );
  });

  it("no cambia al sumar días sin problema", () => {
    fc.assert(
      fc.property(resultados, fc.nat({ max: 1000 }), (r, extra) => {
        expect(medirAcierto({ ...r, silenciosCorrectos: r.silenciosCorrectos + extra })).toEqual(medirAcierto(r));
      }),
    );
  });

  it("sobre una simulación real, coincide con el cálculo directo", () => {
    fc.assert(
      fc.property(casos, (entrada) => {
        const r = simularQuiebres(entrada);
        const { precision, exhaustividad } = medirAcierto(r);
        expect(precision).toBe(r.aciertos + r.falsasAlarmas === 0 ? null : r.aciertos / (r.aciertos + r.falsasAlarmas));
        expect(exhaustividad).toBe(r.aciertos + r.noDetectados === 0 ? null : r.aciertos / (r.aciertos + r.noDetectados));
      }),
    );
  });
});
