import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  cantidad,
  cantidadPositiva,
  centavos,
  centavosNoNegativos,
  formatearUsd,
  multiplicar,
  restar,
  sumar,
} from "@/dominio/dinero";

describe("dinero", () => {
  it("rechaza decimales y valores no finitos", () => {
    expect(() => centavos(1.5)).toThrow();
    expect(() => centavos(Number.NaN)).toThrow();
    expect(() => cantidad(-1)).toThrow();
    expect(() => cantidad(2.5)).toThrow();
  });

  it("sumar y restar son reversibles", () => {
    fc.assert(
      fc.property(fc.integer({ min: -1e9, max: 1e9 }), fc.integer({ min: -1e9, max: 1e9 }), (a, b) => {
        expect(restar(sumar(centavos(a), centavos(b)), centavos(b))).toBe(a);
      }),
    );
  });

  it("multiplicar por cantidad equivale a sumar repetido", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: 0, max: 50 }), (monto, veces) => {
        let acumulado = centavos(0);
        for (let i = 0; i < veces; i += 1) {
          acumulado = sumar(acumulado, centavos(monto));
        }
        expect(multiplicar(centavos(monto), cantidad(veces))).toBe(acumulado);
      }),
    );
  });

  it("una cantidad positiva rechaza cero, negativos y decimales", () => {
    expect(() => cantidadPositiva(0)).toThrow();
    expect(() => cantidadPositiva(-3)).toThrow();
    expect(() => cantidadPositiva(1.5)).toThrow();
    expect(() => cantidadPositiva(Number.NaN)).toThrow();
    expect(cantidadPositiva(1)).toBe(1);
  });

  it("un costo no negativo acepta cero y rechaza negativos y decimales", () => {
    expect(centavosNoNegativos(0)).toBe(0);
    expect(() => centavosNoNegativos(-1)).toThrow();
    expect(() => centavosNoNegativos(0.5)).toThrow();
    expect(() => centavosNoNegativos(Number.POSITIVE_INFINITY)).toThrow();
  });

  it("los constructores aceptan exactamente los enteros que cumplen las restricciones de la base", () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000, max: 1000 }), (valor) => {
        const acepta = (construir: () => unknown) => {
          try {
            construir();
            return true;
          } catch {
            return false;
          }
        };
        expect(acepta(() => cantidadPositiva(valor))).toBe(valor > 0);
        expect(acepta(() => centavosNoNegativos(valor))).toBe(valor >= 0);
      }),
    );
  });

  it("formatea dólares con dos decimales", () => {
    expect(formatearUsd(centavos(0))).toBe("$0.00");
    expect(formatearUsd(centavos(5))).toBe("$0.05");
    expect(formatearUsd(centavos(123456))).toBe("$1,234.56");
    expect(formatearUsd(centavos(-250))).toBe("-$2.50");
  });
});
