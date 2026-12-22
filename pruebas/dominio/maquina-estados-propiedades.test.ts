import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { aMermaid, transicionPermitida, validarMaquina, type MaquinaEstados } from "@/dominio/maquina-estados";

const maquinaArbitrariaArb = fc
  .uniqueArray(fc.constantFrom("a", "b", "c", "d", "e", "f", "g"), { minLength: 1, maxLength: 7 })
  .chain((estados) =>
    fc.record({
      inicial: fc.constantFrom(...estados, "inexistente"),
      transiciones: fc
        .tuple(...estados.map(() => fc.subarray([...estados, "fuera"])))
        .map((destinos) => Object.fromEntries(estados.map((estado, i) => [estado, destinos[i] ?? []]))),
    }),
  );

const maquinaValidaArb = fc
  .integer({ min: 2, max: 9 })
  .chain((largo) =>
    fc
      .tuple(
        ...Array.from({ length: largo - 1 }, (_, i) =>
          fc.record({ padre: fc.integer({ min: 0, max: i }), extras: fc.array(fc.integer({ min: 0, max: i }), { maxLength: 3 }) }),
        ),
      )
      .map((aristas): MaquinaEstados => {
        const destinos: Set<number>[] = Array.from({ length: largo }, () => new Set<number>());
        aristas.forEach(({ padre, extras }, i) => {
          const hijo = i + 1;
          destinos[padre]?.add(hijo);
          for (const origen of extras) {
            destinos[origen]?.add(hijo);
          }
        });
        return {
          inicial: "e0",
          transiciones: Object.fromEntries(destinos.map((salidas, i) => [`e${i}`, [...salidas].map((j) => `e${j}`)])),
        };
      }),
  );

describe("validar una máquina de estados", () => {
  it("nunca falla, con cualquier diagrama, y siempre devuelve una lista", () => {
    fc.assert(
      fc.property(maquinaArbitrariaArb, (maquina) => {
        expect(Array.isArray(validarMaquina(maquina))).toBe(true);
      }),
    );
  });

  it("un diagrama que solo avanza, donde todo cuelga del inicial, no tiene problemas", () => {
    fc.assert(
      fc.property(maquinaValidaArb, (maquina) => {
        expect(validarMaquina(maquina)).toEqual([]);
      }),
    );
  });

  it("un destino que no existe siempre se señala", () => {
    fc.assert(
      fc.property(maquinaValidaArb, fc.integer({ min: 0, max: 8 }), (maquina, indice) => {
        const estados = Object.keys(maquina.transiciones);
        const origen = estados[indice % estados.length] ?? "e0";
        const rota: MaquinaEstados = {
          ...maquina,
          transiciones: { ...maquina.transiciones, [origen]: [...(maquina.transiciones[origen] ?? []), "no-existe"] },
        };
        expect(validarMaquina(rota).some((problema) => problema.includes('"no-existe"'))).toBe(true);
      }),
    );
  });

  it("un estado que apunta a sí mismo siempre se señala", () => {
    fc.assert(
      fc.property(maquinaValidaArb, fc.integer({ min: 0, max: 8 }), (maquina, indice) => {
        const estados = Object.keys(maquina.transiciones);
        const origen = estados[indice % estados.length] ?? "e0";
        const conBucle: MaquinaEstados = {
          ...maquina,
          transiciones: { ...maquina.transiciones, [origen]: [...(maquina.transiciones[origen] ?? []), origen] },
        };
        expect(validarMaquina(conBucle)).toContain(`"${origen}" apunta a sí mismo`);
      }),
    );
  });

  it("un estado agregado sin ninguna entrada siempre se señala como inalcanzable", () => {
    fc.assert(
      fc.property(maquinaValidaArb, (maquina) => {
        const conHuerfano: MaquinaEstados = { ...maquina, transiciones: { ...maquina.transiciones, huerfano: [] } };
        expect(validarMaquina(conHuerfano)).toContain('"huerfano" no se puede alcanzar desde "e0"');
      }),
    );
  });

  it("si todos los estados tienen salida, se señala que no hay estado final", () => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 8 }), (largo) => {
        const transiciones = Object.fromEntries(
          Array.from({ length: largo }, (_, i) => [`e${i}`, [`e${(i + 1) % largo}`]]),
        );
        expect(validarMaquina({ inicial: "e0", transiciones })).toContain("No hay ningún estado final");
      }),
    );
  });

  it("un inicial que no está definido es el único problema que se reporta", () => {
    fc.assert(
      fc.property(maquinaValidaArb, (maquina) => {
        expect(validarMaquina({ ...maquina, inicial: "inexistente" })).toEqual([
          'El estado inicial "inexistente" no está definido',
        ]);
      }),
    );
  });
});

describe("transición permitida", () => {
  it("coincide con la lista de destinos y no depende de nada más", () => {
    fc.assert(
      fc.property(maquinaArbitrariaArb, fc.constantFrom("a", "b", "c", "d", "fuera", "x"), fc.constantFrom("a", "b", "c", "d", "fuera", "x"), (maquina, de, a) => {
        expect(transicionPermitida(maquina, de, a)).toBe((maquina.transiciones[de] ?? []).includes(a));
      }),
    );
  });

  it("desde un estado desconocido no se permite nada", () => {
    fc.assert(
      fc.property(maquinaArbitrariaArb, fc.string(), (maquina, a) => {
        expect(transicionPermitida(maquina, "estado-que-no-existe", a)).toBe(false);
      }),
    );
  });

  it("en pedidos y entregas, los estados finales no permiten ninguna salida", () => {
    for (const maquina of [estadosDePedido, estadosDeEntrega]) {
      const estados = Object.keys(maquina.transiciones);
      for (const final of estados.filter((estado) => (maquina.transiciones[estado] ?? []).length === 0)) {
        for (const destino of estados) {
          expect(transicionPermitida(maquina, final, destino)).toBe(false);
        }
      }
    }
  });
});

describe("diagrama en Mermaid", () => {
  it("lleva cada transición una vez, el inicio, y una salida por cada estado final", () => {
    fc.assert(
      fc.property(maquinaValidaArb, (maquina) => {
        const lineas = aMermaid(maquina).split("\n");
        const aristas = Object.entries(maquina.transiciones).flatMap(([de, destinos]) => destinos.map((a) => `  ${de} --> ${a}`));
        const finales = Object.entries(maquina.transiciones).filter(([, destinos]) => destinos.length === 0);
        expect(lineas[0]).toBe("stateDiagram-v2");
        expect(lineas[1]).toBe(`  [*] --> ${maquina.inicial}`);
        for (const arista of aristas) {
          expect(lineas.filter((linea) => linea === arista)).toHaveLength(1);
        }
        expect(lineas.filter((linea) => linea.endsWith("--> [*]"))).toHaveLength(finales.length);
        expect(lineas).toHaveLength(2 + aristas.length + finales.length);
      }),
    );
  });
});
