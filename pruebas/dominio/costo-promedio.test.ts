import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { costoPromedioPonderado } from "@/dominio/costo-promedio";
import { cantidad, centavos } from "@/dominio/dinero";

const lote = fc.record({
  cantidad: fc.integer({ min: 0, max: 10_000 }).map(cantidad),
  costoUnitario: fc.integer({ min: 0, max: 1_000_000 }).map(centavos),
});

describe("costo promedio ponderado", () => {
  it("queda entre el costo menor y el mayor de los lotes con existencias", () => {
    fc.assert(
      fc.property(lote, lote, (existente, entrante) => {
        const costos = [existente, entrante].filter((l) => l.cantidad > 0).map((l) => l.costoUnitario);
        const promedio = costoPromedioPonderado(existente, entrante);
        if (costos.length === 0) {
          expect(promedio).toBe(entrante.costoUnitario);
        } else {
          expect(promedio).toBeGreaterThanOrEqual(Math.min(...costos));
          expect(promedio).toBeLessThanOrEqual(Math.max(...costos));
        }
      }),
    );
  });

  it("el valor del inventario difiere como máximo medio centavo por unidad", () => {
    fc.assert(
      fc.property(lote, lote, (existente, entrante) => {
        const total = existente.cantidad + entrante.cantidad;
        const promedio = costoPromedioPonderado(existente, entrante);
        const valorReal = existente.cantidad * existente.costoUnitario + entrante.cantidad * entrante.costoUnitario;
        if (total > 0) {
          expect(Math.abs(promedio * total - valorReal)).toBeLessThanOrEqual(total / 2);
        }
      }),
    );
  });

  it("con costos iguales no cambia el promedio", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10_000 }), fc.integer({ min: 1, max: 10_000 }), fc.integer({ min: 0, max: 1e6 }), (a, b, costo) => {
        const resultado = costoPromedioPonderado(
          { cantidad: cantidad(a), costoUnitario: centavos(costo) },
          { cantidad: cantidad(b), costoUnitario: centavos(costo) },
        );
        expect(resultado).toBe(costo);
      }),
    );
  });

  it("calcula un ejemplo a mano", () => {
    const resultado = costoPromedioPonderado(
      { cantidad: cantidad(10), costoUnitario: centavos(100) },
      { cantidad: cantidad(10), costoUnitario: centavos(200) },
    );
    expect(resultado).toBe(150);
  });
});
