import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compararQuiebres, contarAgotados, evaluarQuiebre, type EntradaDeQuiebre } from "@/dominio/quiebres";

const base: EntradaDeQuiebre = {
  disponible: 10,
  unidadesVendidas: 28,
  diasDeVentana: 28,
  diasDeHistorial: 60,
  diasDeEntregaProveedor: 7,
  reserva: 2,
  diasDeCobertura: 14,
};

describe("evaluar un quiebre", () => {
  it("vende 1 al día, el proveedor tarda 7 y hay reserva de 2: el reorden es 9", () => {
    const resultado = evaluarQuiebre({ ...base, disponible: 30 });
    expect(resultado).toEqual({ estado: "bien", diasQueAlcanza: 30, puntoDeReorden: 9, cantidadSugerida: 0 });
  });

  it("con 9 unidades toca reponer, y alcanza hasta que llegue el pedido", () => {
    expect(evaluarQuiebre({ ...base, disponible: 9 })).toMatchObject({ estado: "por_reponer", diasQueAlcanza: 9, puntoDeReorden: 9 });
  });

  it("con menos stock del que se vende mientras llega el pedido, hay que reponer ya", () => {
    expect(evaluarQuiebre({ ...base, disponible: 6 })).toMatchObject({ estado: "reponer_ya", diasQueAlcanza: 6 });
  });

  it("sin disponible y con ventas, está quebrado", () => {
    expect(evaluarQuiebre({ ...base, disponible: 0 })).toMatchObject({ estado: "quebrado", diasQueAlcanza: 0 });
  });

  it("sugiere cubrir la entrega, la cobertura y la reserva menos lo que ya hay", () => {
    expect(evaluarQuiebre({ ...base, disponible: 6 }).cantidadSugerida).toBe(21 + 2 - 6);
  });

  it("sin ventas en la ventana no hay quiebre ni número de días", () => {
    expect(evaluarQuiebre({ ...base, unidadesVendidas: 0, disponible: 0 })).toEqual({ estado: "bien", diasQueAlcanza: null, puntoDeReorden: 2, cantidadSugerida: 0 });
  });

  it("sin historial no inventa nada", () => {
    expect(evaluarQuiebre({ ...base, diasDeHistorial: 0 })).toEqual({ estado: "sin_historial", diasQueAlcanza: null, puntoDeReorden: null, cantidadSugerida: 0 });
  });

  it("con menos historial que la ventana usa los días que hay", () => {
    expect(evaluarQuiebre({ ...base, unidadesVendidas: 7, diasDeHistorial: 7, disponible: 30 })).toMatchObject({ diasQueAlcanza: 30, puntoDeReorden: 9 });
  });

  it("redondea el reorden hacia arriba con enteros, sin errores de coma flotante", () => {
    expect(evaluarQuiebre({ ...base, unidadesVendidas: 3, diasDeVentana: 30, diasDeHistorial: 30, diasDeEntregaProveedor: 30, reserva: 0, disponible: 100 }).puntoDeReorden).toBe(3);
  });
});

describe("contar agotados", () => {
  it("cuenta las filas quebradas, y solo esas", () => {
    const evaluaciones = [{ ...base, disponible: 0 }, { ...base, disponible: 0, unidadesVendidas: 0 }, { ...base, disponible: 1 }, { ...base, disponible: 40 }, { ...base, disponible: 0, diasDeHistorial: 0 }].map(evaluarQuiebre);
    expect(contarAgotados(evaluaciones)).toBe(1);
    expect(contarAgotados([])).toBe(0);
  });
});

describe("ordenar por urgencia", () => {
  const con = (cambios: Partial<EntradaDeQuiebre>) => evaluarQuiebre({ ...base, ...cambios });

  it("quebrado, reponer ya, por reponer, bien y sin historial, en ese orden", () => {
    const mezcladas = [con({ disponible: 100 }), con({ diasDeHistorial: 0 }), con({ disponible: 9 }), con({ disponible: 0 }), con({ disponible: 6 })];
    expect([...mezcladas].sort(compararQuiebres).map((evaluacion) => evaluacion.estado)).toEqual(["quebrado", "reponer_ya", "por_reponer", "bien", "sin_historial"]);
  });

  it("dentro del mismo estado va primero el que menos días alcanza, y sin ventas al final", () => {
    const poco = con({ disponible: 100 });
    const mucho = con({ disponible: 300 });
    const sinVentas = con({ disponible: 100, unidadesVendidas: 0 });
    expect([sinVentas, mucho, poco].sort(compararQuiebres)).toEqual([poco, mucho, sinVentas]);
  });
});

const entrada = fc.record({
  disponible: fc.integer({ min: 0, max: 5000 }),
  unidadesVendidas: fc.integer({ min: 0, max: 5000 }),
  diasDeVentana: fc.integer({ min: 1, max: 90 }),
  diasDeHistorial: fc.integer({ min: 0, max: 400 }),
  diasDeEntregaProveedor: fc.integer({ min: 1, max: 60 }),
  reserva: fc.integer({ min: 0, max: 100 }),
  diasDeCobertura: fc.integer({ min: 0, max: 60 }),
});

describe("propiedades del quiebre", () => {
  it("la cantidad sugerida es un entero no negativo, y positiva solo cuando hay que reponer", () => {
    fc.assert(
      fc.property(entrada, (datos) => {
        const { estado, cantidadSugerida } = evaluarQuiebre(datos);
        expect(Number.isInteger(cantidadSugerida)).toBe(true);
        expect(cantidadSugerida).toBeGreaterThanOrEqual(0);
        expect(cantidadSugerida > 0).toBe(estado === "quebrado" || estado === "reponer_ya" || estado === "por_reponer");
      }),
    );
  });

  it("al llegar lo sugerido, el stock queda por encima del punto de reorden", () => {
    fc.assert(
      fc.property(entrada, (datos) => {
        const { cantidadSugerida, puntoDeReorden } = evaluarQuiebre(datos);
        if (cantidadSugerida > 0 && puntoDeReorden !== null) {
          expect(datos.disponible + cantidadSugerida).toBeGreaterThan(puntoDeReorden);
        }
      }),
    );
  });

  it("vender más nunca baja el punto de reorden ni mejora el estado", () => {
    const orden = ["bien", "por_reponer", "reponer_ya", "quebrado"];
    fc.assert(
      fc.property(entrada, fc.integer({ min: 1, max: 500 }), (datos, mas) => {
        const antes = evaluarQuiebre(datos);
        const despues = evaluarQuiebre({ ...datos, unidadesVendidas: datos.unidadesVendidas + mas });
        if (antes.puntoDeReorden !== null && despues.puntoDeReorden !== null) {
          expect(despues.puntoDeReorden).toBeGreaterThanOrEqual(antes.puntoDeReorden);
        }
        if (antes.estado !== "sin_historial" && despues.estado !== "sin_historial" && datos.unidadesVendidas > 0) {
          expect(orden.indexOf(despues.estado)).toBeGreaterThanOrEqual(orden.indexOf(antes.estado));
        }
      }),
    );
  });

  it("más disponible nunca empeora el estado ni agranda lo sugerido", () => {
    const orden = ["bien", "por_reponer", "reponer_ya", "quebrado"];
    fc.assert(
      fc.property(entrada, fc.integer({ min: 1, max: 500 }), (datos, mas) => {
        const antes = evaluarQuiebre(datos);
        const despues = evaluarQuiebre({ ...datos, disponible: datos.disponible + mas });
        if (antes.estado !== "sin_historial") {
          expect(orden.indexOf(despues.estado)).toBeLessThanOrEqual(orden.indexOf(antes.estado));
          expect(despues.cantidadSugerida).toBeLessThanOrEqual(antes.cantidadSugerida);
        }
      }),
    );
  });

  it("sin historial siempre dice sin_historial, aunque haya ventas", () => {
    fc.assert(fc.property(entrada, (datos) => evaluarQuiebre({ ...datos, diasDeHistorial: 0 }).estado === "sin_historial"));
  });
});
