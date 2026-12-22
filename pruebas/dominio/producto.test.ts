import { describe, expect, it } from "vitest";
import { atributosDeFormulario, centavosDeTexto, margenDe, tipoDeImagen } from "@/dominio/producto";

describe("tipoDeImagen", () => {
  it("reconoce JPEG, PNG y WebP por sus primeros bytes", () => {
    expect(tipoDeImagen(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(tipoDeImagen(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(tipoDeImagen(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
  });

  it("rechaza SVG, HTML y archivos vacíos aunque se llamen .jpg", () => {
    expect(tipoDeImagen(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(tipoDeImagen(new TextEncoder().encode("<html><script>"))).toBeNull();
    expect(tipoDeImagen(new Uint8Array())).toBeNull();
  });
});

describe("margenDe", () => {
  it("calcula ganancia y porcentaje sobre el precio", () => {
    expect(margenDe(10000, 7500)).toEqual({ centavos: 2500, porcentaje: 25 });
    expect(margenDe(9999, 5000)).toEqual({ centavos: 4999, porcentaje: 50 });
  });

  it("sin precio no hay porcentaje, y con pérdida sale negativo", () => {
    expect(margenDe(0, 500)).toEqual({ centavos: -500, porcentaje: null });
    expect(margenDe(1000, 1500)).toEqual({ centavos: -500, porcentaje: -50 });
  });

  it("sin costo registrado no se puede calcular", () => {
    expect(margenDe(1000, 0)).toBeNull();
  });
});

describe("centavosDeTexto", () => {
  it("convierte dólares escritos a centavos", () => {
    expect(centavosDeTexto("12")).toBe(1200);
    expect(centavosDeTexto("1,299.50")).toBe(129950);
    expect(centavosDeTexto(" 0.05 ")).toBe(5);
    expect(centavosDeTexto("$ 10.5")).toBe(1050);
  });

  it("rechaza lo que no es un monto", () => {
    expect(centavosDeTexto("")).toBeNull();
    expect(centavosDeTexto("abc")).toBeNull();
    expect(centavosDeTexto("-3")).toBeNull();
    expect(centavosDeTexto("1.234")).toBeNull();
  });
});

describe("atributosDeFormulario", () => {
  const definiciones = [
    { clave: "marca", etiqueta: "Marca", tipo: "texto" as const, obligatorio: true, unico: false },
    { clave: "ram", etiqueta: "RAM (GB)", tipo: "numero" as const, obligatorio: false, unico: false },
  ];

  it("convierte los números y omite los campos vacíos", () => {
    expect(atributosDeFormulario(definiciones, { marca: " Apple ", ram: "8" })).toEqual({ marca: "Apple", ram: 8 });
    expect(atributosDeFormulario(definiciones, { marca: "Apple", ram: "" })).toEqual({ marca: "Apple" });
  });

  it("deja pasar un número inválido como texto para que la validación lo rechace", () => {
    expect(atributosDeFormulario(definiciones, { marca: "Apple", ram: "ocho" })).toEqual({ marca: "Apple", ram: "ocho" });
  });
});
