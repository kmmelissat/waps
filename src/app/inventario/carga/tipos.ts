import type { confirmarCarga, filasDeCarga, leerArchivoDeCarga, previsualizarCarga, resumenPorSucursalDeCarga } from "@/servidor/acciones/carga";
import type { LecturaDelArchivo } from "@/dominio/carga-asistente";

type ResultadoDeLectura = Awaited<ReturnType<typeof leerArchivoDeCarga>>;

export type DatosDeLectura = Extract<ResultadoDeLectura, { readonly ok: true }>["datos"];
export type HojaDetallada = DatosDeLectura["hojas"][number];

type ResultadoDeRevision = Awaited<ReturnType<typeof previsualizarCarga>>;
type ResultadoDeFilas = Awaited<ReturnType<typeof filasDeCarga>>;

type ResultadoDeConfirmar = Awaited<ReturnType<typeof confirmarCarga>>;

export type DatosDeResumen = Extract<Awaited<ReturnType<typeof resumenPorSucursalDeCarga>>, { readonly ok: true }>["datos"];
export type ResultadoGuardado =Extract<ResultadoDeConfirmar, { readonly ok: true }>["datos"];
export type DatosDeRevision = Extract<ResultadoDeRevision, { readonly ok: true }>["datos"];
export type FilaRevisada = Extract<ResultadoDeFilas, { readonly ok: true }>["datos"]["filas"][number];
export type FiltroDeFilas = "todas" | "errores" | "avisos" | "listas" | "por_confirmar";

export interface EleccionDelDueno {
  readonly categoria?: string | null;
  readonly columnas?: readonly (string | null)[];
}

export type EleccionesDelDueno = Readonly<Record<string, EleccionDelDueno>>;

export function lecturaParaElAsistente(datos: DatosDeLectura, omitidas: ReadonlySet<string>): LecturaDelArchivo {
  return {
    nombreArchivo: datos.nombreArchivo,
    yaCargado: datos.yaCargado,
    hojas: datos.hojas.map((hoja) => ({ nombre: hoja.nombre, estado: hoja.estado, categoria: hoja.categoria, omitida: omitidas.has(hoja.nombre) })),
  };
}

export function eleccionesParaRevisar(datos: DatosDeLectura, omitidas: ReadonlySet<string>): string {
  return JSON.stringify(
    datos.hojas.map((hoja) => (omitidas.has(hoja.nombre) ? { hoja: hoja.nombre, categoria: null } : { hoja: hoja.nombre, categoria: hoja.categoria, columnas: hoja.columnas.map((columna) => columna.clave) })),
  );
}

export function eleccionesParaElServidor(datos: DatosDeLectura, elecciones: EleccionesDelDueno): string {
  return JSON.stringify(
    Object.entries(elecciones).map(([hoja, eleccion]) => ({
      hoja,
      categoria: eleccion.categoria !== undefined ? eleccion.categoria : (datos.hojas.find((candidata) => candidata.nombre === hoja)?.categoria ?? null),
      ...(eleccion.columnas === undefined ? {} : { columnas: eleccion.columnas }),
    })),
  );
}
