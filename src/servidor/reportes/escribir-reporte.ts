import writeExcelFile from "write-excel-file/node";
import type { FilaDeReporte, Reporte } from "@/dominio/reportes";

const formatoDeDinero = "[$$-409]#,##0.00";
const formatoDeMargen = "0.0%";

const texto = (value: string, negrita = false) => ({ value, type: String, ...(negrita ? { fontWeight: "bold" as const } : {}) });
const dinero = (centavos: number) => ({ value: centavos / 100, type: Number, format: formatoDeDinero });
const entero = (value: number) => ({ value, type: Number });
const margen = (valor: number | null) => (valor === null ? null : { value: valor / 100, type: Number, format: formatoDeMargen });

type Celda = ReturnType<typeof texto> | ReturnType<typeof dinero> | ReturnType<typeof entero> | ReturnType<typeof margen>;
type Fila = Celda[];

const encabezados = (nombres: readonly string[]): Fila => nombres.map((nombre) => texto(nombre, true));

function hojaDeFilas(primeraColumna: string, filas: readonly FilaDeReporte[]): Fila[] {
  return [
    encabezados([primeraColumna, "Ventas", "Costo", "Ganancia", "Margen", "Unidades"]),
    ...filas.map((fila) => [texto(fila.nombre), dinero(fila.ventas), dinero(fila.costo), dinero(fila.ganancia), margen(fila.margen), entero(fila.unidades)]),
  ];
}

/** Reportes · Armar el libro de Excel con las ventas, la ganancia y los desgloses del reporte */
export async function libroDeReporte(reporte: Reporte, sucursal: string): Promise<Uint8Array> {
  const { total } = reporte;
  const resumen: Fila[] = [
    [texto("Reporte de ventas", true)],
    [texto("Del"), texto(reporte.rango.desde)],
    [texto("Al"), texto(reporte.rango.hasta)],
    [texto("Sucursal"), texto(sucursal)],
    [],
    [texto("Ventas"), dinero(total.ventas)],
    [texto("Costo"), dinero(total.costo)],
    [texto("Ganancia"), dinero(total.ganancia)],
    [texto("Margen"), margen(total.margen)],
    [texto("Pedidos"), entero(total.pedidos)],
    [texto("Unidades"), entero(total.unidades)],
  ];
  const porDia: Fila[] = [
    encabezados(["Fecha", "Ventas", "Costo", "Ganancia", "Margen", "Unidades"]),
    ...reporte.porDia.map((dia) => [texto(dia.dia), dinero(dia.ventas), dinero(dia.costo), dinero(dia.ganancia), margen(dia.margen), entero(dia.unidades)]),
  ];
  const porProducto: Fila[] = [
    encabezados(["SKU", "Producto", "Ventas", "Costo", "Ganancia", "Margen", "Unidades"]),
    ...reporte.porProducto.map((fila) => [texto(fila.sku), texto(fila.nombre), dinero(fila.ventas), dinero(fila.costo), dinero(fila.ganancia), margen(fila.margen), entero(fila.unidades)]),
  ];
  const buffer = await writeExcelFile([
    { sheet: "Resumen", data: resumen, columns: [{ width: 24 }, { width: 18 }] },
    { sheet: "Por día", data: porDia, columns: [{ width: 14 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 10 }, { width: 10 }] },
    { sheet: "Por sucursal", data: hojaDeFilas("Sucursal", reporte.porSucursal), columns: [{ width: 28 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 10 }, { width: 10 }] },
    { sheet: "Por categoría", data: hojaDeFilas("Categoría", reporte.porCategoria), columns: [{ width: 28 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 10 }, { width: 10 }] },
    { sheet: "Por producto", data: porProducto, columns: [{ width: 16 }, { width: 36 }, { width: 14 }, { width: 14 }, { width: 14 }, { width: 10 }, { width: 10 }] },
  ]).toBuffer();
  return new Uint8Array(buffer);
}
