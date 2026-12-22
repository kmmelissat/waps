import { detectarFilaDeEncabezados, emparejarColumnas, filasLeidasDeLaHoja, type ColumnaEmparejada, type DefinicionDeColumna, type Emparejamiento } from "./carga-columnas";
import { claveDeComparacion } from "./carga-texto";
import type { FilaLeida } from "./carga-validacion";

export interface CategoriaConocida {
  readonly codigo: string;
  readonly nombre: string;
}

export interface ColumnaDeHoja extends ColumnaEmparejada {
  readonly ejemplos: readonly string[];
}

export type LecturaDeHoja =
  | {
      readonly ok: true;
      readonly filaDeEncabezados: number;
      readonly columnas: readonly ColumnaDeHoja[];
      readonly faltan: readonly string[];
      readonly filas: readonly FilaLeida[];
    }
  | { readonly ok: false; readonly motivo: "sin_encabezados" };

const largoMinimoParaContener = 4;
const ejemplosPorColumna = 3;
const filasDeVistaPrevia = 5;

export interface FilaDeVistaPrevia {
  readonly numero: number;
  readonly celdas: readonly string[];
}

/** Carga · Sacar las primeras filas con datos de una hoja, con su número del Excel, para que el dueño las vea antes de revisar */
export function primerasFilas(celdas: readonly (readonly string[])[], filaDeEncabezados: number | null): readonly FilaDeVistaPrevia[] {
  const inicio = filaDeEncabezados === null ? 0 : filaDeEncabezados + 1;
  const filas: FilaDeVistaPrevia[] = [];
  for (let indice = inicio; indice < celdas.length && filas.length < filasDeVistaPrevia; indice += 1) {
    const fila = celdas[indice] ?? [];
    if (fila.some((celda) => celda.trim() !== "")) {
      filas.push({ numero: indice + 1, celdas: fila });
    }
  }
  return filas;
}

/** Carga · Proponer de qué categoría es una hoja según su nombre, solo cuando no hay duda */
export function adivinarCategoria(nombreDeLaHoja: string, categorias: readonly CategoriaConocida[]): string | null {
  const clave = claveDeComparacion(nombreDeLaHoja);
  if (clave === "") {
    return null;
  }
  const igual = categorias.filter((categoria) => claveDeComparacion(categoria.codigo) === clave || claveDeComparacion(categoria.nombre) === clave);
  if (igual.length === 1 && igual[0] !== undefined) {
    return igual[0].codigo;
  }
  if (igual.length > 1) {
    return null;
  }
  const parecidas = categorias.filter((categoria) =>
    [categoria.codigo, categoria.nombre].map(claveDeComparacion).some((otra) => otra.length >= largoMinimoParaContener && clave.length >= largoMinimoParaContener && (clave.includes(otra) || otra.includes(clave))),
  );
  return parecidas.length === 1 && parecidas[0] !== undefined ? parecidas[0].codigo : null;
}

function emparejamientoElegido(encabezados: readonly string[], claves: readonly (string | null)[], definiciones: readonly DefinicionDeColumna[]): Emparejamiento {
  const conocidas = new Set(definiciones.map((definicion) => definicion.clave));
  const usadas = new Set<string>();
  const columnas = encabezados.map((encabezado, indice): ColumnaEmparejada => {
    const clave = claves[indice] ?? null;
    if (clave === null || !conocidas.has(clave)) {
      return { indice, encabezado, clave: null, seguridad: "ninguna" };
    }
    if (usadas.has(clave)) {
      return { indice, encabezado, clave: null, seguridad: "ninguna", repetida: true };
    }
    usadas.add(clave);
    return { indice, encabezado, clave, seguridad: "segura" };
  });
  return { columnas, faltan: definiciones.filter((definicion) => definicion.obligatoria && !usadas.has(definicion.clave)).map((definicion) => definicion.clave) };
}

function ejemplosDeLaColumna(celdas: readonly (readonly string[])[], filaDeEncabezados: number, indice: number): readonly string[] {
  return celdas
    .slice(filaDeEncabezados + 1)
    .map((fila) => fila[indice] ?? "")
    .filter((texto) => texto.trim() !== "")
    .slice(0, ejemplosPorColumna);
}

/** Carga · Leer una hoja: encontrar los encabezados, emparejar las columnas y sacar las filas con su número de fila del Excel */
export function leerHoja(nombre: string, celdas: readonly (readonly string[])[], definiciones: readonly DefinicionDeColumna[], clavesElegidas: readonly (string | null)[] | null): LecturaDeHoja {
  const filaDeEncabezados = detectarFilaDeEncabezados(celdas, definiciones);
  const encabezados = filaDeEncabezados === null ? undefined : celdas[filaDeEncabezados];
  if (filaDeEncabezados === null || encabezados === undefined) {
    return { ok: false, motivo: "sin_encabezados" };
  }
  const emparejamiento = clavesElegidas === null ? emparejarColumnas(encabezados, definiciones) : emparejamientoElegido(encabezados, clavesElegidas, definiciones);
  return {
    ok: true,
    filaDeEncabezados,
    columnas: emparejamiento.columnas.map((columna) => ({ ...columna, ejemplos: ejemplosDeLaColumna(celdas, filaDeEncabezados, columna.indice) })),
    faltan: emparejamiento.faltan,
    filas: filasLeidasDeLaHoja(nombre, celdas, filaDeEncabezados, emparejamiento),
  };
}
