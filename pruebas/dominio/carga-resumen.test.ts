import { describe, expect, it } from "vitest";
import { resumirPorSucursalYProducto, type FilaParaResumir } from "@/dominio/carga-resumen";

const contexto = {
  sucursales: [
    { codigo: "centro", nombre: "Centro", variantes: ["Sucursal Centro"] },
    { codigo: "norte", nombre: "Norte", variantes: [] },
  ],
  aceptadas: new Map([["centrro", "centro"]]),
};

function equipo(sku: string, sucursal: string, costo: string, estado: FilaParaResumir["estado"] = "lista"): FilaParaResumir {
  return { rastreo: "por_unidad", estado, valores: { sku, producto: `Producto ${sku}`, sucursal, costo } };
}

function accesorio(sku: string, sucursal: string, cantidad: string, costo: string): FilaParaResumir {
  return { rastreo: "por_cantidad", estado: "aviso", valores: { sku, producto: `Producto ${sku}`, sucursal, cantidad, costo } };
}

describe("resumen por sucursal y producto", () => {
  it("cuenta equipos y unidades por sucursal y suma el valor al costo", () => {
    const resumen = resumirPorSucursalYProducto(
      [equipo("TEL-1", "Centro", "410.00"), equipo("tel-1", "Sucursal Centro", "400.00"), accesorio("ACC-1", "Centrro", "25", "4.50"), equipo("TEL-1", "Norte", "410.00")],
      contexto,
    );
    expect(resumen).toMatchObject({ equipos: 3, unidades: 25, costoCentavos: 133250 });
    expect(resumen.sucursales.map((sucursal) => [sucursal.codigo, sucursal.equipos, sucursal.unidades, sucursal.costoCentavos])).toEqual([
      ["centro", 2, 25, 92250],
      ["norte", 1, 0, 41000],
    ]);
    expect(resumen.sucursales[0]?.productos).toEqual([
      { sku: "ACC-1", nombre: "Producto ACC-1", equipos: 0, unidades: 25, costoCentavos: 11250 },
      { sku: "TEL-1", nombre: "Producto TEL-1", equipos: 2, unidades: 0, costoCentavos: 81000 },
    ]);
  });

  it("solo cuenta las filas que entran", () => {
    const resumen = resumirPorSucursalYProducto(
      [equipo("TEL-1", "Centro", "410.00", "error"), equipo("TEL-2", "Centro", "410.00", "por_confirmar"), equipo("TEL-3", "Centro", "410.00", "ignorada")],
      contexto,
    );
    expect(resumen).toEqual({ equipos: 0, unidades: 0, costoCentavos: 0, sucursales: [] });
  });

  it("una fila sin SKU se agrupa con el SKU propuesto", () => {
    const resumen = resumirPorSucursalYProducto([{ rastreo: "por_cantidad", estado: "aviso", valores: { producto: "Cable Tipo C", sucursal: "Norte", cantidad: "2", costo: "1.00" } }], contexto);
    expect(resumen.sucursales[0]?.productos[0]).toMatchObject({ sku: "CABLE-TIPO-C", nombre: "Cable Tipo C", unidades: 2, costoCentavos: 200 });
  });

  it("una fila que entra y no se puede leer es un error, no se omite en silencio", () => {
    expect(() => resumirPorSucursalYProducto([equipo("TEL-1", "Otra parte", "410.00")], contexto)).toThrow();
    expect(() => resumirPorSucursalYProducto([equipo("TEL-1", "Centro", "mucho")], contexto)).toThrow();
  });
});
