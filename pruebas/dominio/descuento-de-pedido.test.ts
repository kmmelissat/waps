import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cantidad, centavos } from "@/dominio/dinero";
import { repartirDescuento, totalDelPedido, validarDescuento } from "@/dominio/pedidos";

describe("descuento de un pedido", () => {
  it("el total resta el descuento", () => {
    const lineas = [{ precioUnitario: centavos(1000), cantidad: cantidad(2) }];
    expect(totalDelPedido(lineas, centavos(300))).toBe(1700);
    expect(totalDelPedido(lineas)).toBe(2000);
  });

  it("acepta un descuento con motivo y rechaza los inválidos", () => {
    expect(validarDescuento({ subtotal: 2000, descuento: 0, motivo: null })).toEqual({ ok: true });
    expect(validarDescuento({ subtotal: 2000, descuento: 2000, motivo: "Regalo" })).toEqual({ ok: true });
    expect(validarDescuento({ subtotal: 2000, descuento: 100, motivo: "  " })).toEqual({ ok: false, motivo: "descuento_sin_motivo" });
    expect(validarDescuento({ subtotal: 2000, descuento: 100, motivo: null })).toEqual({ ok: false, motivo: "descuento_sin_motivo" });
    expect(validarDescuento({ subtotal: 2000, descuento: 2001, motivo: "x" })).toEqual({ ok: false, motivo: "descuento_mayor_al_total" });
    expect(validarDescuento({ subtotal: 2000, descuento: -1, motivo: "x" })).toEqual({ ok: false, motivo: "descuento_invalido" });
    expect(validarDescuento({ subtotal: 2000, descuento: 1.5, motivo: "x" })).toEqual({ ok: false, motivo: "descuento_invalido" });
  });

  it("repartir el descuento entre líneas suma exactamente el descuento y nunca pasa del subtotal de la línea", () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 1_000_000 }), { minLength: 1, maxLength: 20 }), fc.double({ min: 0, max: 1, noNaN: true }), (subtotales, parte) => {
        const total = subtotales.reduce((a, b) => a + b, 0);
        const descuento = Math.floor(total * parte);
        const reparto = repartirDescuento(subtotales, descuento);
        expect(reparto).toHaveLength(subtotales.length);
        expect(reparto.reduce((a, b) => a + b, 0)).toBe(descuento);
        reparto.forEach((r, i) => {
          expect(r).toBeGreaterThanOrEqual(0);
          expect(r).toBeLessThanOrEqual(subtotales[i] ?? 0);
        });
      }),
    );
  });

  it("un reparto de 100 entre tres líneas iguales no pierde centavos", () => {
    expect(repartirDescuento([1000, 1000, 1000], 100)).toEqual([34, 33, 33]);
  });

  it("sin descuento o sin líneas devuelve ceros", () => {
    expect(repartirDescuento([500, 500], 0)).toEqual([0, 0]);
    expect(repartirDescuento([], 0)).toEqual([]);
  });
});
