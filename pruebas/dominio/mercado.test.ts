import { describe, expect, it } from "vitest";
import { esquemaEscaparate } from "@/config/escaparate";
import {
  capacidadDelNombre,
  contarFacetas,
  etiquetasDeProducto,
  filtrarMercado,
  leerFiltrosDelMercado,
  marcaDelProducto,
  precioDeOferta,
  type ProductoDelMercado,
} from "@/dominio/mercado";

const producto = (parcial: Partial<ProductoDelMercado>): ProductoDelMercado => ({
  id: "1",
  sku: "A",
  nombre: "iPhone 15 128 GB",
  categoria: "celulares",
  categoriaNombre: "Celulares",
  precioCentavos: 69_900,
  total: 3,
  condiciones: ["nuevo"],
  marca: "Apple",
  capacidad: "128 GB",
  ...parcial,
});

const credito = { desdeCentavos: 30_000, cuotas: 24 };
const ofertas = [{ sku: "B", precioCentavos: 19_900 }];
const contexto = { credito, ofertas };

describe("etiquetas del marketplace", () => {
  it("marca nuevo, usado, crédito y oferta según los datos", () => {
    expect(etiquetasDeProducto(producto({ condiciones: ["nuevo", "usado"] }), contexto)).toEqual(["Brand new", "Like new", "Crédito"]);
    expect(etiquetasDeProducto(producto({ sku: "B", precioCentavos: 25_000, condiciones: ["usado"] }), contexto)).toEqual(["Like new", "Oferta"]);
  });

  it("no pone crédito bajo el mínimo ni sin configuración, ni condición si está agotado", () => {
    expect(etiquetasDeProducto(producto({ precioCentavos: 29_999 }), contexto)).toEqual(["Brand new"]);
    expect(etiquetasDeProducto(producto({ condiciones: [] }), { credito: undefined, ofertas: [] })).toEqual([]);
  });

  it("solo toma el precio de oferta si es menor al precio normal", () => {
    expect(precioDeOferta(producto({ sku: "B", precioCentavos: 25_000 }), ofertas)).toBe(19_900);
    expect(precioDeOferta(producto({ sku: "B", precioCentavos: 10_000 }), ofertas)).toBeNull();
    expect(precioDeOferta(producto({ sku: "Z" }), ofertas)).toBeNull();
  });
});

describe("marca y capacidad", () => {
  const marcas = { Apple: ["iphone", "airpods"], JBL: ["jbl"] };

  it("usa la marca del producto o la reconoce por el nombre", () => {
    expect(marcaDelProducto("Galaxy S25", { marca: "Samsung" }, marcas)).toBe("Samsung");
    expect(marcaDelProducto("AirPods 4", {}, marcas)).toBe("Apple");
    expect(marcaDelProducto("JBL Go 4", { compatibilidad: "Bocina" }, marcas)).toBe("JBL");
    expect(marcaDelProducto("Funda transparente", {}, marcas)).toBe("Otras marcas");
  });

  it("lee la capacidad del nombre", () => {
    expect(capacidadDelNombre("iPhone 15 128 GB")).toBe("128 GB");
    expect(capacidadDelNombre("MacBook Air 1tb")).toBe("1 TB");
    expect(capacidadDelNombre("Cable USB-C 1 m")).toBeNull();
  });
});

describe("filtros del marketplace", () => {
  const lista = [
    producto({ id: "1", sku: "A", nombre: "iPhone 15", precioCentavos: 69_900, condiciones: ["nuevo"] }),
    producto({ id: "2", sku: "B", nombre: "iPhone 13", precioCentavos: 25_000, condiciones: ["usado"], capacidad: "256 GB" }),
    producto({ id: "3", sku: "C", nombre: "Cargador", categoria: "accesorios", categoriaNombre: "Accesorios", precioCentavos: 1_500, total: 0, condiciones: [], marca: "Otras marcas", capacidad: null }),
  ];
  const filtrar = (consulta: Record<string, string | string[]>) => filtrarMercado(lista, leerFiltrosDelMercado(consulta), contexto).map((p) => p.id);

  it("sin filtros devuelve todo ordenado por nombre", () => {
    expect(filtrar({})).toEqual(["3", "2", "1"]);
  });

  it("filtra por condición, categoría, crédito, oferta y disponibilidad", () => {
    expect(filtrar({ cond: "usado" })).toEqual(["2"]);
    expect(filtrar({ cat: "accesorios" })).toEqual(["3"]);
    expect(filtrar({ credito: "1" })).toEqual(["1"]);
    expect(filtrar({ oferta: "1" })).toEqual(["2"]);
    expect(filtrar({ hoy: "1" })).toEqual(["2", "1"]);
  });

  it("permite elegir varias marcas, categorías y capacidades a la vez", () => {
    expect(filtrar({ marca: ["Apple", "Otras marcas"] })).toEqual(["3", "2", "1"]);
    expect(filtrar({ marca: "Otras marcas" })).toEqual(["3"]);
    expect(filtrar({ cat: ["accesorios", "celulares"] })).toEqual(["3", "2", "1"]);
    expect(filtrar({ cap: "256 GB" })).toEqual(["2"]);
    expect(filtrar({ cap: ["256 GB", "128 GB"] })).toEqual(["2", "1"]);
  });

  it("filtra por rango de precio usando el precio de oferta", () => {
    expect(filtrar({ min: "100", max: "300" })).toEqual(["2"]);
    expect(filtrar({ min: "150" })).toEqual(["2", "1"]);
    expect(filtrar({ min: "200" })).toEqual(["1"]);
    expect(filtrar({ max: "199" })).toEqual(["3", "2"]);
    expect(filtrar({ max: "150", min: "100" })).toEqual([]);
  });

  it("busca por texto y ordena por precio", () => {
    expect(filtrar({ q: "iphone", orden: "precio-asc" })).toEqual(["2", "1"]);
    expect(filtrar({ orden: "precio-desc" })).toEqual(["1", "2", "3"]);
  });

  it("ignora valores inválidos en la URL", () => {
    expect(leerFiltrosDelMercado({ cond: "roto", orden: "azar", cat: "No Válida!", hoy: "si", min: "-5", max: "abc", cap: "mucho", marca: " " })).toEqual({
      texto: "",
      categorias: [],
      marcas: [],
      capacidades: [],
      condicion: null,
      credito: false,
      oferta: false,
      soloHoy: false,
      precioMinCentavos: null,
      precioMaxCentavos: null,
      orden: "nombre",
    });
  });

  it("cuenta cada opción sin aplicar el filtro de su propio grupo", () => {
    const filtros = leerFiltrosDelMercado({ marca: "Apple" });
    const facetas = contarFacetas(lista, filtros, contexto);
    expect(facetas.marcas.get("Apple")).toBe(2);
    expect(facetas.marcas.get("Otras marcas")).toBe(1);
    expect(facetas.categorias.get("celulares")).toBe(2);
    expect(facetas.categorias.get("accesorios")).toBeUndefined();
    expect(facetas.nuevo).toBe(1);
    expect(facetas.usado).toBe(1);
    expect(facetas.oferta).toBe(1);
    expect(facetas.hoy).toBe(2);
  });
});

describe("configuración de ofertas, crédito y marcas", () => {
  it("las acepta con valores por defecto", () => {
    expect(esquemaEscaparate.parse({}).ofertas).toEqual([]);
    expect(esquemaEscaparate.parse({}).marcas).toEqual({});
    expect(esquemaEscaparate.parse({}).credito).toBeUndefined();
    expect(esquemaEscaparate.safeParse({ credito: { desdeCentavos: 30_000, cuotas: 24 }, ofertas: [{ sku: "B", precioCentavos: 100 }], marcas: { Apple: ["iphone"] } }).success).toBe(true);
  });

  it("rechaza cuotas y precios no válidos", () => {
    expect(esquemaEscaparate.safeParse({ credito: { desdeCentavos: 0, cuotas: 24 } }).success).toBe(false);
    expect(esquemaEscaparate.safeParse({ ofertas: [{ sku: "B", precioCentavos: 0 }] }).success).toBe(false);
  });
});
