import { expect, type Page } from "@playwright/test";
import writeExcelFile from "write-excel-file/node";

export const tipoXlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const encabezadosDeCelulares = ["SKU", "Producto", "IMEI", "Condición", "Sucursal", "Marca", "Almacenamiento", "Color"];
export const filaDeCelulares = ["TEL-1", "Teléfono Alfa", "350000000000119", "nuevo", "Las Cascadas", "Alfa", "128 GB", "Negro"];
export const encabezadosDeEquipos = [...encabezadosDeCelulares, "Costo", "Precio"];

export interface HojaDePrueba {
  readonly nombre: string;
  readonly encabezados: readonly string[];
  readonly fila?: readonly string[];
  readonly filas?: readonly (readonly string[])[];
}

export async function entrar(page: Page, correo: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

export async function libroConHojas(hojas: readonly HojaDePrueba[]): Promise<Buffer> {
  const celdas = (valores: readonly string[]) => valores.map((valor) => ({ value: valor, type: String }));
  const datos = hojas.map((hoja) => ({ sheet: hoja.nombre, data: [celdas(hoja.encabezados), ...(hoja.filas ?? [hoja.fila ?? []]).map(celdas)] }));
  return Buffer.from(await writeExcelFile(datos).toArrayBuffer());
}

export function imeiValido(numero: number): string {
  const cuerpo = `35${String(numero).padStart(12, "0")}`;
  let suma = 0;
  for (let posicion = 0; posicion < cuerpo.length; posicion += 1) {
    const digito = Number(cuerpo[cuerpo.length - 1 - posicion]);
    const doble = posicion % 2 === 0 ? digito * 2 : digito;
    suma += doble > 9 ? doble - 9 : doble;
  }
  return `${cuerpo}${(10 - (suma % 10)) % 10}`;
}

export function filaDeEquipo(numero: number, sucursal = "Las Cascadas", imei = imeiValido(numero)): string[] {
  return [`TEL-${numero}`, `Teléfono ${numero}`, imei, "nuevo", sucursal, "Alfa", "128 GB", "Negro", "410.00", "589.00"];
}
