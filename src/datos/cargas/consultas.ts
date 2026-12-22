import { and, asc, count, eq, inArray, type SQL } from "drizzle-orm";
import { z } from "zod";
import { coincideConBusqueda } from "@/dominio/carga-busqueda";
import { limpiarTexto } from "@/dominio/carga-texto";
import type { EstadoDeFila, Problema } from "@/dominio/carga-validacion";
import type { Ejecutor } from "../cliente";
import { cargaInicial, cargaInicialFila } from "../esquema";

export interface CargaGuardada {
  readonly id: string;
  readonly estado: string;
  readonly nombreArchivo: string;
  readonly hojas: Readonly<Record<string, string>>;
  readonly sucursalesAceptadas: Readonly<Record<string, string>>;
}

export type FiltroDeFilasDeCarga = "todas" | "errores" | "avisos" | "listas" | "por_confirmar";

export interface FilaDeCargaGuardada {
  readonly hoja: string;
  readonly numero: number;
  readonly estado: EstadoDeFila;
  readonly problemas: readonly Problema[];
  readonly valores: Readonly<Record<string, string>>;
}

export const esquemaDeResumen = z.object({ hojas: z.record(z.string(), z.string()).default({}), sucursalesAceptadas: z.record(z.string(), z.string()).default({}) }).loose();
const esquemaDeValores = z.record(z.string(), z.string());
const esquemaDeProblemas = z.array(z.object({ codigo: z.string(), nivel: z.enum(["error", "aviso", "info"]), mensaje: z.string() }));
const esquemaDeEstado = z.enum(["lista", "aviso", "error", "por_confirmar", "ignorada"]);

const estadosPorFiltro: Readonly<Record<Exclude<FiltroDeFilasDeCarga, "todas">, readonly EstadoDeFila[]>> = {
  errores: ["error"],
  avisos: ["aviso"],
  listas: ["lista"],
  por_confirmar: ["por_confirmar"],
};

/** Cargas · Leer una carga guardada con el nombre del archivo, su estado y la categoría de cada hoja */
export async function obtenerCarga(ejecutor: Ejecutor, id: string): Promise<CargaGuardada | null> {
  const [fila] = await ejecutor
    .select({ id: cargaInicial.id, estado: cargaInicial.estado, nombreArchivo: cargaInicial.nombreArchivo, resumen: cargaInicial.resumen })
    .from(cargaInicial)
    .where(eq(cargaInicial.id, id));
  if (fila === undefined) {
    return null;
  }
  const resumen = esquemaDeResumen.parse(fila.resumen);
  return { id: fila.id, estado: fila.estado, nombreArchivo: fila.nombreArchivo, hojas: resumen.hojas, sucursalesAceptadas: resumen.sucursalesAceptadas };
}

/** Cargas · Buscar una carga ya aplicada con la misma huella de archivo */
export async function cargaAplicadaConHuellaDeArchivo(ejecutor: Ejecutor, huellaArchivo: string): Promise<{ readonly nombreArchivo: string; readonly aplicadoEn: Date | null } | null> {
  const [fila] = await ejecutor
    .select({ nombreArchivo: cargaInicial.nombreArchivo, aplicadoEn: cargaInicial.aplicadoEn })
    .from(cargaInicial)
    .where(and(eq(cargaInicial.estado, "aplicada"), eq(cargaInicial.huellaArchivo, huellaArchivo)))
    .limit(1);
  return fila ?? null;
}

function condicionDelFiltro(cargaId: string, filtro: FiltroDeFilasDeCarga): SQL | undefined {
  const delaCarga = eq(cargaInicialFila.cargaId, cargaId);
  return filtro === "todas" ? delaCarga : and(delaCarga, inArray(cargaInicialFila.resultado, [...estadosPorFiltro[filtro]]));
}

function aFila(fila: typeof cargaInicialFila.$inferSelect): FilaDeCargaGuardada {
  return {
    hoja: fila.hoja,
    numero: fila.numero,
    estado: esquemaDeEstado.parse(fila.resultado),
    problemas: esquemaDeProblemas.parse(fila.problemas),
    valores: esquemaDeValores.parse(fila.datosOriginales),
  };
}

/** Cargas · Leer una parte de las filas guardadas de una carga, con su filtro y su búsqueda, en el orden del Excel */
export async function filasDeCargaGuardada(
  ejecutor: Ejecutor,
  consulta: { readonly cargaId: string; readonly filtro: FiltroDeFilasDeCarga; readonly desde: number; readonly limite: number; readonly busqueda?: string | undefined },
): Promise<{ readonly total: number; readonly filas: readonly FilaDeCargaGuardada[] }> {
  const condicion = condicionDelFiltro(consulta.cargaId, consulta.filtro);
  const busqueda = limpiarTexto(consulta.busqueda ?? "");
  if (busqueda !== "") {
    const todas = await ejecutor.select().from(cargaInicialFila).where(condicion).orderBy(asc(cargaInicialFila.hoja), asc(cargaInicialFila.numero));
    const coinciden = todas.map(aFila).filter((fila) => coincideConBusqueda(fila.valores, busqueda));
    return { total: coinciden.length, filas: coinciden.slice(consulta.desde, consulta.desde + consulta.limite) };
  }
  const [conteo] = await ejecutor.select({ total: count() }).from(cargaInicialFila).where(condicion);
  const filas = await ejecutor.select().from(cargaInicialFila).where(condicion).orderBy(asc(cargaInicialFila.hoja), asc(cargaInicialFila.numero)).limit(consulta.limite).offset(consulta.desde);
  return { total: conteo?.total ?? 0, filas: filas.map(aFila) };
}

/** Cargas · Leer todas las filas que entran de una carga (listas o con aviso), para resumirlas */
export async function filasQueEntran(ejecutor: Ejecutor, cargaId: string): Promise<readonly FilaDeCargaGuardada[]> {
  const filas = await ejecutor
    .select()
    .from(cargaInicialFila)
    .where(and(eq(cargaInicialFila.cargaId, cargaId), inArray(cargaInicialFila.resultado, ["lista", "aviso"])))
    .orderBy(asc(cargaInicialFila.hoja), asc(cargaInicialFila.numero));
  return filas.map(aFila);
}

/** Cargas · Leer todas las filas que no entran de una carga (con error o por confirmar), para armar el archivo de errores */
export async function filasQueNoEntran(ejecutor: Ejecutor, cargaId: string): Promise<readonly FilaDeCargaGuardada[]> {
  const filas = await ejecutor
    .select()
    .from(cargaInicialFila)
    .where(and(eq(cargaInicialFila.cargaId, cargaId), inArray(cargaInicialFila.resultado, ["error", "por_confirmar"])))
    .orderBy(asc(cargaInicialFila.hoja), asc(cargaInicialFila.numero));
  return filas.map(aFila);
}
