import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { aMermaid, transicionPermitida, validarMaquina, type MaquinaEstados } from "@/dominio/maquina-estados";

describe("máquina de estados", () => {
  it("los diagramas de pedido y entrega están bien armados", () => {
    expect(validarMaquina(estadosDePedido)).toEqual([]);
    expect(validarMaquina(estadosDeEntrega)).toEqual([]);
  });

  it("detecta estado inicial inexistente", () => {
    expect(validarMaquina({ inicial: "x", transiciones: { a: [] } })).not.toEqual([]);
  });

  it("detecta destinos no definidos, huérfanos y sin salida", () => {
    const problemas = validarMaquina({
      inicial: "a",
      transiciones: { a: ["b", "z"], b: ["c"], c: ["b"], huerfano: [] },
    });
    expect(problemas.join("\n")).toContain('"a" apunta a "z"');
    expect(problemas.join("\n")).toContain('"huerfano" no se puede alcanzar');
    expect(problemas.join("\n")).toContain('Desde "b" no se puede llegar a ningún estado final');
  });

  it("una cadena lineal siempre es válida y solo permite avanzar un paso", () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 12 }), (largo) => {
        const nombres = Array.from({ length: largo }, (_, i) => `e${i}`);
        const transiciones: Record<string, string[]> = {};
        nombres.forEach((nombre, i) => {
          transiciones[nombre] = i + 1 < largo ? [`e${i + 1}`] : [];
        });
        const maquina: MaquinaEstados = { inicial: "e0", transiciones };
        expect(validarMaquina(maquina)).toEqual([]);
        for (const de of nombres) {
          for (const a of nombres) {
            const esperado = Number(a.slice(1)) === Number(de.slice(1)) + 1;
            expect(transicionPermitida(maquina, de, a)).toBe(esperado);
          }
        }
      }),
    );
  });

  it("dibuja todas las transiciones en Mermaid", () => {
    const texto = aMermaid(estadosDePedido);
    expect(texto).toContain("[*] --> reservado");
    expect(texto).toContain("pagado --> preparado");
    expect(texto).toContain("entregado --> [*]");
  });
});
