import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cantidad, centavos } from "@/dominio/dinero";
import { codigoDePedido, totalDeLinea, totalDelPedido } from "@/dominio/pedidos";

const lineaArb = fc.record({
  precio: fc.integer({ min: 0, max: 5_000_000 }),
  veces: fc.integer({ min: 1, max: 100 }),
});

function aLinea(valor: { precio: number; veces: number }) {
  return { precioUnitario: centavos(valor.precio), cantidad: cantidad(valor.veces) };
}

describe("totales de un pedido", () => {
  it("una línea cuesta precio por cantidad", () => {
    fc.assert(
      fc.property(lineaArb, (linea) => {
        expect(totalDeLinea(aLinea(linea))).toBe(linea.precio * linea.veces);
      }),
    );
  });

  it("el total del pedido es la suma de sus líneas, en cualquier orden", () => {
    fc.assert(
      fc.property(fc.array(lineaArb, { maxLength: 30 }), (lineas) => {
        const esperado = lineas.reduce((suma, linea) => suma + linea.precio * linea.veces, 0);
        expect(totalDelPedido(lineas.map(aLinea))).toBe(esperado);
        expect(totalDelPedido(lineas.map(aLinea).reverse())).toBe(esperado);
      }),
    );
  });

  it("partir un pedido en dos no cambia el total", () => {
    fc.assert(
      fc.property(fc.array(lineaArb, { maxLength: 30 }), fc.nat(30), (lineas, corte) => {
        const todas = lineas.map(aLinea);
        const izquierda = todas.slice(0, corte);
        const derecha = todas.slice(corte);
        expect(totalDelPedido(izquierda) + totalDelPedido(derecha)).toBe(totalDelPedido(todas));
      }),
    );
  });

  it("un pedido sin líneas cuesta cero", () => {
    expect(totalDelPedido([])).toBe(0);
  });
});

describe("código de pedido", () => {
  it("tiene siempre el mismo formato y evita caracteres que se confunden", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 - 1 }), (semilla) => {
        let estado = semilla;
        const azar = (limite: number) => {
          estado = (estado * 1103515245 + 12345) % 2 ** 31;
          return estado % limite;
        };
        expect(codigoDePedido(azar)).toMatch(/^P-[2-9A-HJ-NP-Z]{6}$/);
      }),
    );
  });

  it("depende solo del azar que recibe", () => {
    expect(codigoDePedido(() => 0)).toBe("P-222222");
    expect(codigoDePedido((limite) => limite - 1)).toBe("P-ZZZZZZ");
  });
});
