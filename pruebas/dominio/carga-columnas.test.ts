import { describe, expect, it } from "vitest";
import { distanciaDeEdicion } from "@/dominio/carga-texto";
import { detectarFilaDeEncabezados, emparejarColumnas, filasLeidasDeLaHoja, type DefinicionDeColumna } from "@/dominio/carga-columnas";

const definiciones: readonly DefinicionDeColumna[] = [
  { clave: "sku", nombres: ["SKU", "Cod", "Código"], obligatoria: true },
  { clave: "producto", nombres: ["Producto", "Modelo", "Nombre"], obligatoria: true },
  { clave: "imei", nombres: ["IMEI", "Serie"], obligatoria: false },
  { clave: "sucursal", nombres: ["Sucursal", "Suc"], obligatoria: true },
  { clave: "cantidad", nombres: ["Cantidad", "Cant"], obligatoria: false },
  { clave: "costo", nombres: ["Costo", "P. costo"], obligatoria: true },
];

describe("distanciaDeEdicion", () => {
  it.each([
    ["", "", 0],
    ["a", "", 1],
    ["sucursal", "sucursl", 1],
    ["kitten", "sitting", 3],
  ])("%j y %j están a %d", (a, b, esperado) => {
    expect(distanciaDeEdicion(a, b)).toBe(esperado);
  });
});

describe("detectarFilaDeEncabezados", () => {
  it("salta los títulos y las filas vacías de arriba", () => {
    const hoja = [["Inventario de ejemplo 2026"], [], ["", "Reporte"], ["Cod", "Modelo", "Suc", "Cant", "P. costo"], ["A1", "Teléfono", "Centro", "3", "4.50"]];
    expect(detectarFilaDeEncabezados(hoja, definiciones)).toBe(3);
  });

  it("pide marcarla si ninguna fila tiene al menos 3 nombres conocidos", () => {
    expect(detectarFilaDeEncabezados([["Cod", "Modelo"], ["A", "B"]], definiciones)).toBeNull();
    expect(detectarFilaDeEncabezados([], definiciones)).toBeNull();
  });

  it("ignora mayúsculas, tildes y espacios al reconocer", () => {
    expect(detectarFilaDeEncabezados([["  CÓDIGO ", "producto", "  SUCURSAL"]], definiciones)).toBe(0);
  });
});

describe("emparejarColumnas", () => {
  it("reconoce sinónimos y deja lo demás para ignorar", () => {
    const resultado = emparejarColumnas(["Cod", "Modelo", "IMEI", "Suc", "Cant", "P. costo", "Observaciones"], definiciones);
    expect(resultado.columnas.map((columna) => columna.clave)).toEqual(["sku", "producto", "imei", "sucursal", "cantidad", "costo", null]);
    expect(resultado.columnas.map((columna) => columna.seguridad)).toEqual(["segura", "segura", "segura", "segura", "segura", "segura", "ninguna"]);
    expect(resultado.faltan).toEqual([]);
  });

  it("una columna casi igual se propone como dudosa", () => {
    const resultado = emparejarColumnas(["SKU", "Producto", "Sucursl", "Costo"], definiciones);
    expect(resultado.columnas[2]).toMatchObject({ clave: "sucursal", seguridad: "dudosa" });
  });

  it("si dos columnas piden lo mismo, la primera gana y la otra se ignora", () => {
    const resultado = emparejarColumnas(["SKU", "Producto", "Sucursal", "Costo", "Costo"], definiciones);
    expect(resultado.columnas[3]).toMatchObject({ clave: "costo", seguridad: "segura" });
    expect(resultado.columnas[4]).toMatchObject({ clave: null, seguridad: "ninguna", repetida: true });
  });

  it("avisa qué columnas obligatorias faltan", () => {
    expect(emparejarColumnas(["Producto", "Sucursal"], definiciones).faltan).toEqual(["sku", "costo"]);
  });

  it("una columna vacía no se empareja", () => {
    expect(emparejarColumnas(["", "SKU"], definiciones).columnas[0]).toMatchObject({ clave: null, seguridad: "ninguna" });
  });
});

describe("filasLeidasDeLaHoja", () => {
  const hoja = [["Título"], ["Cod", "Modelo", "Suc", "Cant", "P. costo"], ["A1", "Teléfono", "Centro", "3", "4.50"], [], ["A2", "Funda", "Norte", "5", "1.00"]];
  const emparejamiento = emparejarColumnas(hoja[1] ?? [], definiciones);

  it("usa el número de fila del Excel y solo las columnas emparejadas", () => {
    const filas = filasLeidasDeLaHoja("Accesorios", hoja, 1, emparejamiento);
    expect(filas.map((fila) => fila.numero)).toEqual([3, 4, 5]);
    expect(filas[0]).toEqual({ hoja: "Accesorios", numero: 3, valores: { sku: "A1", producto: "Teléfono", sucursal: "Centro", cantidad: "3", costo: "4.50" } });
  });

  it("deja la fila vacía con valores vacíos para que se cuente como ignorada", () => {
    const filas = filasLeidasDeLaHoja("Accesorios", hoja, 1, emparejamiento);
    expect(Object.values(filas[1]?.valores ?? {}).every((valor) => valor === "")).toBe(true);
  });

  it("completa las filas más cortas que el encabezado", () => {
    const filas = filasLeidasDeLaHoja("H", [["Cod", "Modelo", "Suc"], ["A1"]], 0, emparejarColumnas(["Cod", "Modelo", "Suc"], definiciones));
    expect(filas[0]?.valores).toEqual({ sku: "A1", producto: "", sucursal: "" });
  });
});
