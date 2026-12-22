import { createHash } from "node:crypto";
import { limitesDeLectura } from "@/config/carga";
import readExcelFile, { InvalidInputError } from "read-excel-file/node";

export interface HojaLeida {
  readonly nombre: string;
  readonly celdas: readonly (readonly string[])[];
}

export type LecturaDelLibro =
  | { readonly ok: true; readonly hojas: readonly HojaLeida[] }
  | { readonly ok: false; readonly motivo: "no_es_xlsx" | "demasiado_grande" | "ilegible" };

const firmaDeZip = [0x50, 0x4b, 0x03, 0x04];

function esZip(bytes: Uint8Array): boolean {
  return firmaDeZip.every((byte, posicion) => bytes[posicion] === byte);
}

const firmaDeFinDeDirectorio = 0x06054b50;
const firmaDeEntradaCentral = 0x02014b50;
const largoMinimoDeFin = 22;
const largoMaximoDeComentario = 0xffff;
const sinTamanoEnZip32 = 0xffffffff;

function inspeccionarZip(bytes: Uint8Array): "ok" | "demasiado_grande" | "ilegible" {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const desde = Math.max(0, bytes.length - largoMinimoDeFin - largoMaximoDeComentario);
  let fin = -1;
  for (let posicion = bytes.length - largoMinimoDeFin; posicion >= desde; posicion -= 1) {
    if (vista.getUint32(posicion, true) === firmaDeFinDeDirectorio) {
      fin = posicion;
      break;
    }
  }
  if (fin < 0) {
    return "ilegible";
  }
  const entradas = vista.getUint16(fin + 10, true);
  const inicio = vista.getUint32(fin + 16, true);
  if (entradas > limitesDeLectura.maximoDeEntradas || entradas === 0xffff || inicio === sinTamanoEnZip32) {
    return "demasiado_grande";
  }
  let posicion = inicio;
  let total = 0;
  for (let indice = 0; indice < entradas; indice += 1) {
    if (posicion + 46 > bytes.length || vista.getUint32(posicion, true) !== firmaDeEntradaCentral) {
      return "ilegible";
    }
    const tamano = vista.getUint32(posicion + 24, true);
    if (tamano === sinTamanoEnZip32) {
      return "demasiado_grande";
    }
    total += tamano;
    if (total > limitesDeLectura.maximoDeBytesDescomprimidos) {
      return "demasiado_grande";
    }
    posicion += 46 + vista.getUint16(posicion + 28, true) + vista.getUint16(posicion + 30, true) + vista.getUint16(posicion + 32, true);
  }
  return "ok";
}

function aTexto(celda: string | number | boolean | Date | null | undefined): string {
  if (celda === null || celda === undefined) {
    return "";
  }
  if (typeof celda === "boolean") {
    return celda ? "VERDADERO" : "FALSO";
  }
  if (celda instanceof Date) {
    return celda.toISOString().slice(0, 10);
  }
  return String(celda);
}

/** Carga · Calcular la huella SHA-256 de los bytes de un archivo */
export function huellaDeBytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Carga · Leer un libro de Excel (.xlsx) como hojas de texto, sin ejecutar macros ni seguir enlaces */
export async function leerLibro(bytes: Uint8Array, limites: { readonly maximoDeBytes: number }): Promise<LecturaDelLibro> {
  if (bytes.length > limites.maximoDeBytes) {
    return { ok: false, motivo: "demasiado_grande" };
  }
  if (!esZip(bytes)) {
    return { ok: false, motivo: "no_es_xlsx" };
  }
  const inspeccion = inspeccionarZip(bytes);
  if (inspeccion !== "ok") {
    return { ok: false, motivo: inspeccion };
  }
  try {
    const hojas = await readExcelFile(Buffer.from(bytes), { parseNumber: (texto: string) => texto });
    const leidas: HojaLeida[] = [];
    for (const hoja of hojas) {
      if (hoja.data.length > limitesDeLectura.maximoDeFilasPorHoja) {
        return { ok: false, motivo: "demasiado_grande" };
      }
      const ancho = hoja.data.reduce((mayor, fila) => (fila.length > mayor ? fila.length : mayor), 0);
      if (ancho > limitesDeLectura.maximoDeColumnasPorHoja) {
        return { ok: false, motivo: "demasiado_grande" };
      }
      leidas.push({ nombre: hoja.sheet, celdas: hoja.data.map((fila) => Array.from({ length: ancho }, (_, columna) => aTexto(fila[columna]))) });
    }
    return { ok: true, hojas: leidas };
  } catch (error) {
    if (error instanceof InvalidInputError && (error.code === "XLS_FILE_NOT_SUPPORTED" || error.code === "FILE_NOT_SUPPORTED")) {
      return { ok: false, motivo: "no_es_xlsx" };
    }
    return { ok: false, motivo: "ilegible" };
  }
}
