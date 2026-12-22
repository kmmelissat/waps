import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { crearLimitador } from "@/dominio/limite-de-intentos";

describe("límite de intentos", () => {
  it("deja pasar hasta el máximo dentro de la ventana y corta el siguiente", () => {
    const limitador = crearLimitador({ maximo: 3, ventanaMs: 1000 });
    expect([0, 100, 200, 300].map((t) => limitador.intentar("a", t))).toEqual([true, true, true, false]);
  });

  it("superado solo cuenta lo registrado, no las consultas", () => {
    const limitador = crearLimitador({ maximo: 2, ventanaMs: 1000 });
    for (let i = 0; i < 5; i++) expect(limitador.superado("a", i)).toBe(false);
    limitador.registrar("a", 10);
    limitador.registrar("a", 20);
    expect(limitador.superado("a", 30)).toBe(true);
    expect(limitador.superado("a", 1011)).toBe(false);
  });

  it("cada cliente tiene su propia cuenta", () => {
    const limitador = crearLimitador({ maximo: 1, ventanaMs: 1000 });
    expect(limitador.intentar("a", 0)).toBe(true);
    expect(limitador.intentar("b", 0)).toBe(true);
    expect(limitador.intentar("a", 1)).toBe(false);
  });

  it("vuelve a dejar pasar cuando los intentos viejos salen de la ventana", () => {
    const limitador = crearLimitador({ maximo: 2, ventanaMs: 1000 });
    limitador.intentar("a", 0);
    limitador.intentar("a", 500);
    expect(limitador.intentar("a", 900)).toBe(false);
    expect(limitador.intentar("a", 1001)).toBe(true);
    expect(limitador.intentar("a", 1002)).toBe(false);
  });

  it("un intento rechazado no alarga el castigo", () => {
    const limitador = crearLimitador({ maximo: 1, ventanaMs: 1000 });
    limitador.intentar("a", 0);
    for (let t = 1; t < 1000; t += 100) limitador.intentar("a", t);
    expect(limitador.intentar("a", 1001)).toBe(true);
  });

  it("reiniciar borra la cuenta de todos", () => {
    const limitador = crearLimitador({ maximo: 1, ventanaMs: 1000 });
    limitador.intentar("a", 0);
    limitador.reiniciar();
    expect(limitador.intentar("a", 1)).toBe(true);
  });

  it("propiedad: en cualquier ventana nunca pasan más del máximo", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 60 }), (maximo, instantes) => {
        const limitador = crearLimitador({ maximo, ventanaMs: 1000 });
        const orden = [...instantes].sort((a, b) => a - b);
        const aceptados = orden.filter((t) => limitador.intentar("x", t));
        for (const inicio of aceptados) {
          expect(aceptados.filter((t) => t >= inicio && t < inicio + 1000).length).toBeLessThanOrEqual(maximo);
        }
      }),
    );
  });
});
