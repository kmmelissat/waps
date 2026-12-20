import { describe, expect, it } from "vitest";
import { definicionesDeColumnas, reglasDeCarga, sucursalesParaCarga } from "@/config/carga";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { detectarFilaDeEncabezados, emparejarColumnas } from "@/dominio/carga-columnas";
import { buscarSucursal } from "@/dominio/carga-sucursales";

function variante(cambios: Record<string, unknown>) {
  return esquemaConfiguracionComercio.safeParse({ ...configuracionTiendaCelulares, ...cambios });
}

describe("carga inicial en la configuración", () => {
  it("las reglas de equipos salen de la categoría y de la configuración", () => {
    const reglas = reglasDeCarga(configuracionTiendaCelulares, "equipos");
    expect(reglas.rastreo).toBe("por_unidad");
    expect(reglas.validacionDeIdentificador).toBe("imei");
    expect(reglas.campos.map((campo) => campo.clave)).toEqual(["marca", "almacenamiento", "color"]);
    expect(reglas.campos.find((campo) => campo.clave === "almacenamiento")?.opciones).toContain("128 GB");
    expect(reglas.grados.length).toBeGreaterThan(0);
    expect(reglas.condiciones.nuevo).toEqual({ condicion: "nuevo", grado: null });
    expect(reglas.condiciones.usado).toEqual({ condicion: "usado", grado: null });
    expect(reglas.umbralDeCantidadAlta).toBe(1000);
  });

  it("un grado escrito en la columna de condición se lee como usado con ese grado", () => {
    const reglas = reglasDeCarga(configuracionTiendaCelulares, "equipos");
    const grado = reglas.grados[0] ?? "";
    expect(reglas.condiciones[grado.toLowerCase()]).toEqual({ condicion: "usado", grado });
  });

  it("las categorías por cantidad no llevan identificador ni grados", () => {
    const reglas = reglasDeCarga(configuracionTiendaCelulares, "accesorios");
    expect(reglas.rastreo).toBe("por_cantidad");
    expect(reglas.validacionDeIdentificador).toBeNull();
    expect(reglas.grados).toEqual([]);
  });

  it("pedir una categoría que no existe falla", () => {
    expect(() => reglasDeCarga(configuracionTiendaCelulares, "no_existe")).toThrow();
  });

  it("las columnas obligatorias de equipos incluyen el identificador, la condición y los campos obligatorios", () => {
    const obligatorias = definicionesDeColumnas(configuracionTiendaCelulares, "equipos")
      .filter((definicion) => definicion.obligatoria)
      .map((definicion) => definicion.clave);
    expect(obligatorias).toEqual(expect.arrayContaining(["producto", "imei", "condicion", "sucursal", "costo", "marca", "almacenamiento", "color"]));
    expect(obligatorias).not.toContain("cantidad");
    expect(obligatorias).not.toContain("precio");
  });

  it("las columnas obligatorias de accesorios piden cantidad y no piden identificador", () => {
    const obligatorias = definicionesDeColumnas(configuracionTiendaCelulares, "accesorios")
      .filter((definicion) => definicion.obligatoria)
      .map((definicion) => definicion.clave);
    expect(obligatorias).toEqual(expect.arrayContaining(["producto", "sucursal", "cantidad", "costo"]));
    expect(obligatorias).not.toContain("imei");
    expect(obligatorias).not.toContain("condicion");
  });

  it("reconoce los encabezados de la etiqueta de la categoría y los sinónimos de la configuración", () => {
    const definiciones = definicionesDeColumnas(configuracionTiendaCelulares, "equipos");
    const emparejamiento = emparejarColumnas(["Cod", "Modelo", "IMEI", "Marca", "Almacenamiento", "Color", "Estado", "Suc", "P. costo", "P. venta"], definiciones);
    expect(emparejamiento.faltan).toEqual([]);
    expect(emparejamiento.columnas.map((columna) => columna.clave)).toEqual(["sku", "producto", "imei", "marca", "almacenamiento", "color", "condicion", "sucursal", "costo", "precio"]);
  });

  it("encuentra la fila de encabezados con los nombres de la configuración", () => {
    const definiciones = definicionesDeColumnas(configuracionTiendaCelulares, "accesorios");
    const hoja = [["Inventario viejo"], [""], ["Cod", "Descripción", "Suc", "Cant", "Costo"]];
    expect(detectarFilaDeEncabezados(hoja, definiciones)).toBe(2);
  });

  it("las sucursales de la carga traen sus variantes", () => {
    const sucursales = sucursalesParaCarga(configuracionTiendaCelulares);
    expect(sucursales.map((sucursal) => sucursal.codigo)).toEqual(configuracionTiendaCelulares.sucursales.map((sucursal) => sucursal.codigo));
    expect(buscarSucursal("Ramblas Santa Tecla", sucursales)).toEqual({ tipo: "variante", codigo: "tecla" });
    expect(buscarSucursal("Santa", sucursales).tipo).toBe("ambigua");
  });

  it("la configuración ficticia trae sus propias variantes y sinónimos, no los de la otra tienda", () => {
    const sucursales = sucursalesParaCarga(configuracionComercioFicticio);
    expect(sucursales.flatMap((sucursal) => sucursal.variantes)).toEqual(["Bodega Puerto"]);
    expect(buscarSucursal("bodega puerto", sucursales)).toEqual({ tipo: "variante", codigo: "puerto" });
    const nombres = definicionesDeColumnas(configuracionComercioFicticio, "accesorios").flatMap((definicion) => definicion.nombres);
    expect(nombres).toContain("Unidades");
    expect(nombres).not.toContain("Cant");
    expect(buscarSucursal("Ramblas Santa Tecla", sucursales).tipo).toBe("desconocida");
  });

  it("rechaza una variante que apunta a dos sucursales", () => {
    const [primera, segunda, ...resto] = configuracionTiendaCelulares.sucursales;
    const resultado = variante({ sucursales: [{ ...primera, variantes: ["Centro"] }, { ...segunda, variantes: ["centro"] }, ...resto] });
    expect(resultado.success).toBe(false);
  });

  it("rechaza una variante igual al nombre de otra sucursal", () => {
    const [primera, segunda, ...resto] = configuracionTiendaCelulares.sucursales;
    const resultado = variante({ sucursales: [{ ...primera, variantes: [segunda?.nombre] }, segunda, ...resto] });
    expect(resultado.success).toBe(false);
  });

  it("rechaza un grado repetido o una condición que no es nuevo ni usado", () => {
    const equipos = configuracionTiendaCelulares.categorias[0];
    expect(variante({ categorias: [{ ...equipos, grados: ["Bueno", "bueno"] }] }).success).toBe(false);
    expect(variante({ carga: { condiciones: { raro: { condicion: "otra" } } } }).success).toBe(false);
  });

  it("rechaza un grado en una categoría por cantidad", () => {
    const accesorios = configuracionTiendaCelulares.categorias.find((categoria) => categoria.codigo === "accesorios");
    expect(variante({ categorias: [{ ...accesorios, grados: ["Bueno"] }] }).success).toBe(false);
  });

  it("rechaza una condición que apunta a un grado fuera de la lista", () => {
    expect(variante({ carga: { condiciones: { "casi nuevo": { condicion: "usado", grado: "Inventado" } } } }).success).toBe(false);
  });

  it("sin bloque de carga usa los valores por defecto", () => {
    const resto = Object.fromEntries(Object.entries(configuracionTiendaCelulares).filter(([clave]) => clave !== "carga"));
    const leido = esquemaConfiguracionComercio.parse(resto);
    expect(leido.carga.maximoDeFilas).toBe(5000);
    expect(leido.carga.maximoDeBytes).toBe(10 * 1024 * 1024);
    expect(leido.carga.umbralDeCantidadAlta).toBe(1000);
  });
});
