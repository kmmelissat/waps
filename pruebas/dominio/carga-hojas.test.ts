import { describe, expect, it } from "vitest";
import { definicionesDeColumnas } from "@/config/carga";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { adivinarCategoria, leerHoja, primerasFilas } from "@/dominio/carga-hojas";

const categorias = configuracionTiendaCelulares.categorias.map((categoria) => ({ codigo: categoria.codigo, nombre: categoria.nombre }));
const definicionesDeAccesorios = definicionesDeColumnas(configuracionTiendaCelulares, "accesorios");
const definicionesDeEquipos = definicionesDeColumnas(configuracionTiendaCelulares, "equipos");

describe("adivinar la categoría de una hoja", () => {
  it("reconoce el código o el nombre de la categoría sin importar mayúsculas ni tildes", () => {
    expect(adivinarCategoria("Equipos", categorias)).toBe("equipos");
    expect(adivinarCategoria("ACCESORIOS", categorias)).toBe("accesorios");
    expect(adivinarCategoria("celulares", categorias)).toBe("equipos");
    expect(adivinarCategoria("MacBook y portátiles", categorias)).toBe("computadoras");
  });

  it("no adivina cuando el nombre no se parece a ninguna categoría", () => {
    expect(adivinarCategoria("Hoja1", categorias)).toBeNull();
    expect(adivinarCategoria("", categorias)).toBeNull();
  });
});

describe("vista previa de una hoja", () => {
  const celdas = [["Título"], ["SKU", "Producto"], ["A", "Uno"], ["", "  "], ["B", ""], ["C", "Tres"], ["D", "Cuatro"], ["E", "Cinco"], ["F", "Seis"]];

  it("da las primeras 5 filas con datos después de los encabezados, con su número del Excel", () => {
    const filas = primerasFilas(celdas, 1);
    expect(filas.map((fila) => fila.numero)).toEqual([3, 5, 6, 7, 8]);
    expect(filas[1]).toEqual({ numero: 5, celdas: ["B", ""] });
  });

  it("sin encabezados conocidos empieza desde la primera fila", () => {
    expect(primerasFilas(celdas, null).map((fila) => fila.numero)).toEqual([1, 2, 3, 5, 6]);
    expect(primerasFilas([], null)).toEqual([]);
  });
});

describe("leer una hoja", () => {
  const celdas = [
    ["Inventario viejo de la tienda", "", "", "", ""],
    ["", "", "", "", ""],
    ["Cod", "Descripción", "Suc", "Cant", "Costo"],
    ["ACC-1", "Cable USB-C", "Santa Tecla", "25", "4.50"],
    ["", "", "", "", ""],
    ["TOTAL", "", "", "25", ""],
  ];

  it("encuentra los encabezados y devuelve las filas con el número de fila del Excel", () => {
    const lectura = leerHoja("Accesorios", celdas, definicionesDeAccesorios, null);
    expect(lectura.ok).toBe(true);
    if (!lectura.ok) return;
    expect(lectura.filaDeEncabezados).toBe(2);
    expect(lectura.faltan).toEqual([]);
    expect(lectura.filas.map((fila) => fila.numero)).toEqual([4, 5, 6]);
    expect(lectura.filas[0]).toEqual({ hoja: "Accesorios", numero: 4, valores: { sku: "ACC-1", producto: "Cable USB-C", sucursal: "Santa Tecla", cantidad: "25", costo: "4.50" } });
  });

  it("avisa cuáles columnas obligatorias faltan", () => {
    const sinCosto = celdas.map((fila) => fila.slice(0, 4));
    const lectura = leerHoja("Accesorios", sinCosto, definicionesDeAccesorios, null);
    expect(lectura.ok && lectura.faltan).toEqual(["costo"]);
  });

  it("usa las columnas que eligió el dueño en lugar de las propuestas", () => {
    const lectura = leerHoja("Accesorios", celdas, definicionesDeAccesorios, ["sku", "producto", "sucursal", "cantidad", "precio"]);
    expect(lectura.ok).toBe(true);
    if (!lectura.ok) return;
    expect(lectura.faltan).toEqual(["costo"]);
    expect(lectura.filas[0]?.valores.precio).toBe("4.50");
    expect(lectura.filas[0]?.valores.costo).toBeUndefined();
  });

  it("una columna elegida dos veces cuenta una sola vez y la otra se ignora", () => {
    const lectura = leerHoja("Accesorios", celdas, definicionesDeAccesorios, ["sku", "producto", "sucursal", "cantidad", "cantidad"]);
    expect(lectura.ok && lectura.columnas.filter((columna) => columna.clave === "cantidad")).toHaveLength(1);
  });

  it("una clave elegida que la categoría no tiene se ignora", () => {
    const lectura = leerHoja("Accesorios", celdas, definicionesDeAccesorios, ["sku", "producto", "sucursal", "cantidad", "imei"]);
    expect(lectura.ok && lectura.columnas.map((columna) => columna.clave)).toEqual(["sku", "producto", "sucursal", "cantidad", null]);
  });

  it("sin encabezados reconocibles dice que no los encontró", () => {
    const lectura = leerHoja("Hoja1", [["a", "b"], ["c", "d"]], definicionesDeEquipos, null);
    expect(lectura).toEqual({ ok: false, motivo: "sin_encabezados" });
  });

  it("una hoja vacía no tiene encabezados", () => {
    expect(leerHoja("Hoja1", [], definicionesDeEquipos, null)).toEqual({ ok: false, motivo: "sin_encabezados" });
  });

  it("encabezados sin ninguna fila de datos dan una lista vacía", () => {
    const lectura = leerHoja("Accesorios", [["SKU", "Producto", "Sucursal", "Cantidad", "Costo"]], definicionesDeAccesorios, null);
    expect(lectura.ok && lectura.filas).toEqual([]);
  });

  it("deja ver tres ejemplos por columna para el dueño", () => {
    const lectura = leerHoja("Accesorios", celdas, definicionesDeAccesorios, null);
    expect(lectura.ok && lectura.columnas[1]?.ejemplos).toEqual(["Cable USB-C"]);
    expect(lectura.ok && lectura.columnas[0]?.ejemplos).toEqual(["ACC-1", "TOTAL"]);
  });
});
