import { describe, expect, it } from "vitest";
import { fotosDelColor, leerColores, leerEspecificaciones, opcionesDeCuotas, productosParecidos } from "@/dominio/ficha-de-producto";

describe("leerColores", () => {
  it("deja solo colores con nombre y hex válido, sin repetir nombres", () => {
    const leidos = leerColores([
      { nombre: " Azul ", hex: "#3a7bd5" },
      { nombre: "azul", hex: "#000000" },
      { nombre: "", hex: "#111111" },
      { nombre: "Rojo", hex: "rojo" },
      "texto",
      null,
    ]);
    expect(leidos).toEqual([{ nombre: "Azul", hex: "#3a7bd5" }]);
  });

  it("devuelve vacío si no es una lista", () => {
    expect(leerColores(null)).toEqual([]);
    expect(leerColores({})).toEqual([]);
  });
});

describe("leerEspecificaciones", () => {
  it("descarta filas incompletas y recorta espacios", () => {
    expect(leerEspecificaciones([{ etiqueta: " Chip ", valor: " A16 " }, { etiqueta: "Pantalla", valor: "" }, { valor: "x" }])).toEqual([{ etiqueta: "Chip", valor: "A16" }]);
  });
});

describe("opcionesDeCuotas", () => {
  it("ofrece 3, 6, 12 y el máximo, sin interés, redondeando hacia arriba", () => {
    expect(opcionesDeCuotas(52_000, 24, 20_000)).toEqual([
      { cantidad: 3, montoCentavos: 17_334 },
      { cantidad: 6, montoCentavos: 8_667 },
      { cantidad: 12, montoCentavos: 4_334 },
      { cantidad: 24, montoCentavos: 2_167 },
    ]);
  });

  it("no ofrece cuotas por debajo del monto mínimo ni por encima del máximo", () => {
    expect(opcionesDeCuotas(10_000, 24, 20_000)).toEqual([]);
    expect(opcionesDeCuotas(52_000, 3, 20_000).map((opcion) => opcion.cantidad)).toEqual([3]);
  });

  it("sin crédito configurado no hay cuotas", () => {
    expect(opcionesDeCuotas(52_000, null, null)).toEqual([]);
  });
});

describe("fotosDelColor", () => {
  const fotos = [
    { id: "a", color: null },
    { id: "b", color: "Azul" },
    { id: "c", color: "Rosa" },
    { id: "d", color: "azul" },
  ];

  it("con color elegido muestra las de ese color primero y luego las generales", () => {
    expect(fotosDelColor(fotos, "Azul").map((foto) => foto.id)).toEqual(["b", "d", "a"]);
  });

  it("si el color no tiene fotos propias muestra todas", () => {
    expect(fotosDelColor(fotos, "Verde").map((foto) => foto.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("sin color elegido muestra todas", () => {
    expect(fotosDelColor(fotos, null)).toHaveLength(4);
  });
});

describe("productosParecidos", () => {
  const productos = [
    { id: "1", categoria: "tablets", precioCentavos: 52_000, grupo: "ipad" },
    { id: "2", categoria: "tablets", precioCentavos: 64_000, grupo: "ipad" },
    { id: "3", categoria: "tablets", precioCentavos: 69_000, grupo: "air" },
    { id: "4", categoria: "tablets", precioCentavos: 130_000, grupo: "pro" },
    { id: "5", categoria: "equipos", precioCentavos: 52_500, grupo: "x" },
  ];

  const actual = { id: "1", categoria: "tablets", precioCentavos: 52_000, grupo: "ipad" };

  it("elige de la misma categoría, excluye al mismo y a sus versiones, y ordena por cercanía de precio", () => {
    expect(productosParecidos(actual, productos, 4).map((p) => p.id)).toEqual(["3", "4"]);
  });

  it("respeta el máximo", () => {
    expect(productosParecidos(actual, productos, 1)).toHaveLength(1);
  });
});
