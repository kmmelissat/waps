import { createHash } from "node:crypto";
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
  try {
    const hojas = await readExcelFile(Buffer.from(bytes), { parseNumber: (texto: string) => texto });
    return {
      ok: true,
      hojas: hojas.map((hoja) => {
        const ancho = Math.max(0, ...hoja.data.map((fila) => fila.length));
        return { nombre: hoja.sheet, celdas: hoja.data.map((fila) => Array.from({ length: ancho }, (_, columna) => aTexto(fila[columna]))) };
      }),
    };
  } catch (error) {
    if (error instanceof InvalidInputError && (error.code === "XLS_FILE_NOT_SUPPORTED" || error.code === "FILE_NOT_SUPPORTED")) {
      return { ok: false, motivo: "no_es_xlsx" };
    }
    return { ok: false, motivo: "ilegible" };
  }
}
