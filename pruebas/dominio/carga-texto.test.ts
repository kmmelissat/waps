import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { claveDeComparacion, leerCantidad, leerMontoEnCentavos, limpiarTexto } from "@/dominio/carga-texto";

describe("limpiarTexto", () => {
  it("quita espacios del borde y dobles", () => {
    expect(limpiarTexto("  Teléfono   A15 \t 128 GB  ")).toBe("Teléfono A15 128 GB");
  });

  it("unifica las tildes escritas en dos partes", () => {
    expect(limpiarTexto("Teléfono")).toBe("Teléfono");
  });

  it("es idempotente", () => {
    fc.assert(fc.property(fc.string(), (texto) => limpiarTexto(limpiarTexto(texto)) === limpiarTexto(texto)));
  });
});

describe("claveDeComparacion", () => {
  it("ignora mayúsculas, tildes, guiones y espacios dobles", () => {
    expect(claveDeComparacion("Las  RAMBLAS - Santa Técla")).toBe(claveDeComparacion("las ramblas santa tecla"));
  });

  it("distingue textos distintos", () => {
    expect(claveDeComparacion("128 GB")).not.toBe(claveDeComparacion("256 GB"));
  });

  it("es idempotente", () => {
    fc.assert(fc.property(fc.string(), (texto) => claveDeComparacion(claveDeComparacion(texto)) === claveDeComparacion(texto)));
  });
});

describe("leerCantidad", () => {
  it.each([
    ["5", 5],
    ["5.0", 5],
    [" 25 ", 25],
    ["0", 0],
    ["-3", -3],
  ])("lee %s como %d", (texto, esperado) => {
    expect(leerCantidad(texto)).toEqual({ ok: true, valor: esperado });
  });

  it.each(["5.5", "cinco", "", "  ", "1e3", "12 unidades", "3,5"])("rechaza %j", (texto) => {
    expect(leerCantidad(texto).ok).toBe(false);
  });

  it("distingue vacío de no entero", () => {
    expect(leerCantidad("")).toEqual({ ok: false, motivo: "vacia" });
    expect(leerCantidad("5.5")).toEqual({ ok: false, motivo: "no_entera" });
  });
});

describe("leerMontoEnCentavos", () => {
  it.each([
    ["$1,250.50", 125050],
    ["1250.5", 125050],
    ["1.250,50", 125050],
    ["410.00", 41000],
    ["410", 41000],
    ["$ 4.50", 450],
    ["4,50", 450],
    ["0.99", 99],
    ["1,250,000", 125000000],
    ["1.250.000", 125000000],
    ["USD 9.99", 999],
    ["0", 0],
  ])("lee %s como %d centavos", (texto, esperado) => {
    expect(leerMontoEnCentavos(texto)).toEqual({ ok: true, centavos: esperado });
  });

  it.each([
    ["1.250", "ambiguo"],
    ["1,250", "ambiguo"],
    ["$4,900", "ambiguo"],
    ["", "vacio"],
    ["   ", "vacio"],
    ["-5.00", "negativo"],
    ["(5.00)", "negativo"],
    ["abc", "formato"],
    ["12.3.4", "formato"],
    ["1,2,3", "formato"],
    ["1.2345", "decimales"],
    ["0.125", "decimales"],
    ["1.", "formato"],
    ["1,250.5.0", "formato"],
  ])("rechaza %j por %s", (texto, motivo) => {
    expect(leerMontoEnCentavos(texto)).toEqual({ ok: false, motivo });
  });

  it("escribir los centavos con dos decimales y leerlos devuelve lo mismo", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 999_999_999 }), (centavos) => {
        const texto = `${String(Math.floor(centavos / 100))}.${String(centavos % 100).padStart(2, "0")}`;
        expect(leerMontoEnCentavos(texto)).toEqual({ ok: true, centavos });
      }),
    );
  });

  it("con separador de miles y de decimales, en cualquiera de las dos formas, da lo mismo", () => {
    fc.assert(
      fc.property(fc.integer({ min: 100_000, max: 999_999_999 }), (centavos) => {
        const dolares = Math.floor(centavos / 100);
        const agrupado = (separador: string) => String(dolares).replace(/\B(?=(\d{3})+(?!\d))/g, separador);
        const decimales = String(centavos % 100).padStart(2, "0");
        expect(leerMontoEnCentavos(`$${agrupado(",")}.${decimales}`)).toEqual({ ok: true, centavos });
        expect(leerMontoEnCentavos(`${agrupado(".")},${decimales}`)).toEqual({ ok: true, centavos });
      }),
    );
  });

  it("nunca devuelve centavos fraccionarios ni negativos", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 20 }), (texto) => {
        const lectura = leerMontoEnCentavos(texto);
        return !lectura.ok || (Number.isSafeInteger(lectura.centavos) && lectura.centavos >= 0);
      }),
    );
  });
});
