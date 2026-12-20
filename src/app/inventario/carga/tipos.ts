import type { leerArchivoDeCarga } from "@/servidor/acciones/carga";
import type { LecturaDelArchivo } from "@/dominio/carga-asistente";

type ResultadoDeLectura = Awaited<ReturnType<typeof leerArchivoDeCarga>>;

export type DatosDeLectura = Extract<ResultadoDeLectura, { readonly ok: true }>["datos"];
export type HojaDetallada = DatosDeLectura["hojas"][number];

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

export function eleccionesParaElServidor(datos: DatosDeLectura, elecciones: EleccionesDelDueno): string {
  return JSON.stringify(
    Object.entries(elecciones).map(([hoja, eleccion]) => ({
      hoja,
      categoria: eleccion.categoria !== undefined ? eleccion.categoria : (datos.hojas.find((candidata) => candidata.nombre === hoja)?.categoria ?? null),
      ...(eleccion.columnas === undefined ? {} : { columnas: eleccion.columnas }),
    })),
  );
}
