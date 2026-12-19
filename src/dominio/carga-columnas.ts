import { claveDeComparacion, distanciaDeEdicion, limpiarTexto } from "./carga-texto";
import type { FilaLeida } from "./carga-validacion";

export interface DefinicionDeColumna {
  readonly clave: string;
  readonly nombres: readonly string[];
  readonly obligatoria: boolean;
}

export type SeguridadDelEmparejamiento = "segura" | "dudosa" | "ninguna";

export interface ColumnaEmparejada {
  readonly indice: number;
  readonly encabezado: string;
  readonly clave: string | null;
  readonly seguridad: SeguridadDelEmparejamiento;
  readonly repetida?: true;
}

export interface Emparejamiento {
  readonly columnas: readonly ColumnaEmparejada[];
  readonly faltan: readonly string[];
}

const encabezadosConocidosMinimos = 3;
const largoMinimoParaParecerse = 4;

function claveDelNombre(nombre: string): string {
  return claveDeComparacion(nombre);
}

function reconocer(encabezado: string, definiciones: readonly DefinicionDeColumna[]): { readonly clave: string; readonly seguridad: "segura" | "dudosa" } | null {
  const clave = claveDelNombre(encabezado);
  if (clave === "") {
    return null;
  }
  const igual = definiciones.find((definicion) => definicion.nombres.some((nombre) => claveDelNombre(nombre) === clave));
  if (igual !== undefined) {
    return { clave: igual.clave, seguridad: "segura" };
  }
  if (clave.length < largoMinimoParaParecerse) {
    return null;
  }
  const parecidas = definiciones.filter((definicion) =>
    definicion.nombres.some((nombre) => claveDelNombre(nombre).length >= largoMinimoParaParecerse && distanciaDeEdicion(clave, claveDelNombre(nombre)) === 1),
  );
  return parecidas.length === 1 && parecidas[0] !== undefined ? { clave: parecidas[0].clave, seguridad: "dudosa" } : null;
}

/** Carga · Encontrar la fila de encabezados de una hoja, que no siempre es la primera */
export function detectarFilaDeEncabezados(hoja: readonly (readonly string[])[], definiciones: readonly DefinicionDeColumna[]): number | null {
  const indice = hoja.findIndex((fila) => fila.filter((celda) => reconocer(celda, definiciones)?.seguridad === "segura").length >= encabezadosConocidosMinimos);
  return indice === -1 ? null : indice;
}

/** Carga · Proponer qué es cada columna del archivo y qué columnas obligatorias faltan */
export function emparejarColumnas(encabezados: readonly string[], definiciones: readonly DefinicionDeColumna[]): Emparejamiento {
  const usadas = new Set<string>();
  const columnas = encabezados.map((encabezado, indice): ColumnaEmparejada => {
    const texto = limpiarTexto(encabezado);
    const lectura = reconocer(texto, definiciones);
    if (lectura === null) {
      return { indice, encabezado: texto, clave: null, seguridad: "ninguna" };
    }
    if (usadas.has(lectura.clave)) {
      return { indice, encabezado: texto, clave: null, seguridad: "ninguna", repetida: true };
    }
    usadas.add(lectura.clave);
    return { indice, encabezado: texto, clave: lectura.clave, seguridad: lectura.seguridad };
  });
  const faltan = definiciones.filter((definicion) => definicion.obligatoria && !usadas.has(definicion.clave)).map((definicion) => definicion.clave);
  return { columnas, faltan };
}

/** Carga · Pasar las filas de una hoja a filas con nombre de columna y número de fila del Excel */
export function filasLeidasDeLaHoja(
  hoja: string,
  celdas: readonly (readonly string[])[],
  filaDeEncabezados: number,
  emparejamiento: Emparejamiento,
): readonly FilaLeida[] {
  const emparejadas = emparejamiento.columnas.filter((columna) => columna.clave !== null);
  return celdas.slice(filaDeEncabezados + 1).map((fila, posicion) => ({
    hoja,
    numero: filaDeEncabezados + posicion + 2,
    valores: Object.fromEntries(emparejadas.map((columna) => [columna.clave ?? "", limpiarTexto(fila[columna.indice] ?? "")])),
  }));
}
