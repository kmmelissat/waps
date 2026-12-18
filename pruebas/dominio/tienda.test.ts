import { describe, expect, it } from "vitest";
import { disponibilidadDeProducto, elegirDestacados, enlaceDeWhatsapp, filasDeDatos } from "@/dominio/tienda";

describe("enlace de WhatsApp", () => {
  it("arma el enlace con el número y el mensaje codificado", () => {
    expect(enlaceDeWhatsapp("50377449291", "Hola, me interesa: iPhone 16 (79,00 $) & más")).toBe(
      "https://wa.me/50377449291?text=Hola%2C%20me%20interesa%3A%20iPhone%2016%20(79%2C00%20%24)%20%26%20m%C3%A1s",
    );
  });

  it("sin número no hay enlace", () => {
    expect(enlaceDeWhatsapp(undefined, "Hola")).toBeNull();
    expect(enlaceDeWhatsapp("", "Hola")).toBeNull();
  });
});

describe("datos de un producto para la ficha", () => {
  const campos = [
    { clave: "marca", etiqueta: "Marca" },
    { clave: "almacenamiento", etiqueta: "Almacenamiento" },
    { clave: "color", etiqueta: "Color" },
  ];

  it("muestra solo los campos de la categoría que tienen valor, en el orden de la categoría", () => {
    expect(filasDeDatos(campos, { color: "Negro", marca: "Apple", extra: "x", almacenamiento: "" })).toEqual([
      { etiqueta: "Marca", valor: "Apple" },
      { etiqueta: "Color", valor: "Negro" },
    ]);
  });

  it("convierte números y descarta lo que no es texto ni número", () => {
    expect(filasDeDatos([{ clave: "bateria", etiqueta: "Batería" }, { clave: "nota", etiqueta: "Nota" }], { bateria: 92, nota: { a: 1 } })).toEqual([
      { etiqueta: "Batería", valor: "92" },
    ]);
  });

  it("sin campos definidos no muestra nada", () => {
    expect(filasDeDatos([], { marca: "Apple" })).toEqual([]);
  });
});

describe("disponibilidad de un producto en la tienda", () => {
  it("sin sucursal elegida, hay o no hay en alguna", () => {
    expect(disponibilidadDeProducto({ total: 3, enSucursal: null })).toBe("hoy");
    expect(disponibilidadDeProducto({ total: 0, enSucursal: null })).toBe("agotado");
  });

  it("con sucursal elegida distingue la sucursal, otra sucursal y agotado", () => {
    expect(disponibilidadDeProducto({ total: 5, enSucursal: 2 })).toBe("hoy_aqui");
    expect(disponibilidadDeProducto({ total: 5, enSucursal: 0 })).toBe("otra_sucursal");
    expect(disponibilidadDeProducto({ total: 0, enSucursal: 0 })).toBe("agotado");
  });
});

describe("productos destacados del inicio", () => {
  const producto = (id: string, categoria: string, disponible: boolean) => ({ id, categoria, disponible });

  it("toma como máximo la cantidad pedida, solo disponibles y una por categoría antes de repetir", () => {
    const elegidos = elegirDestacados(
      [
        producto("a1", "A", true),
        producto("a2", "A", true),
        producto("b1", "B", false),
        producto("b2", "B", true),
        producto("c1", "C", true),
        producto("d1", "D", true),
        producto("e1", "E", true),
      ],
      4,
    );
    expect(elegidos.map((p) => p.id)).toEqual(["a1", "b2", "c1", "d1"]);
  });

  it("si hay menos categorías que lugares, completa repitiendo categoría sin repetir productos", () => {
    const elegidos = elegirDestacados([producto("a1", "A", true), producto("a2", "A", true), producto("b1", "B", true)], 4);
    expect(elegidos.map((p) => p.id)).toEqual(["a1", "b1", "a2"]);
  });

  it("sin productos disponibles no destaca nada", () => {
    expect(elegirDestacados([producto("a1", "A", false)], 4)).toEqual([]);
  });
});
