import { and, eq, or } from "drizzle-orm";
import type { EstadoDeFila, Problema, ResumenDeCarga } from "@/dominio/carga-validacion";
import type { Ejecutor } from "../cliente";
import { cargaInicial, cargaInicialFila } from "../esquema";

export interface FilaParaGuardar {
  readonly hoja: string;
  readonly numero: number;
  readonly valores: Readonly<Record<string, string>>;
  readonly estado: EstadoDeFila;
  readonly problemas: readonly Problema[];
}

export interface DatosDeBorrador {
  readonly nombreArchivo: string;
  readonly huellaArchivo: string;
  readonly huellaContenido: string;
  readonly subidaPorId: string;
  readonly filas: readonly FilaParaGuardar[];
  readonly resumen: ResumenDeCarga;
  readonly hojas?: Readonly<Record<string, string>>;
}

export type ResultadoDeBorrador =
  | { readonly ok: true; readonly cargaId: string }
  | { readonly ok: false; readonly motivo: "ya_cargado"; readonly nombreArchivo: string; readonly aplicadoEn: Date | null };

const filasPorBloque = 500;

/** Cargas · Guardar la revisión de un archivo como borrador, sin tocar el inventario, si no se cargó ya */
export async function crearBorradorDeCarga(ejecutor: Ejecutor, datos: DatosDeBorrador): Promise<ResultadoDeBorrador> {
  return ejecutor.transaction(async (tx) => {
    const [previa] = await tx
      .select({ nombreArchivo: cargaInicial.nombreArchivo, aplicadoEn: cargaInicial.aplicadoEn })
      .from(cargaInicial)
      .where(and(eq(cargaInicial.estado, "aplicada"), or(eq(cargaInicial.huellaArchivo, datos.huellaArchivo), eq(cargaInicial.huellaContenido, datos.huellaContenido))))
      .limit(1);
    if (previa !== undefined) {
      return { ok: false, motivo: "ya_cargado", nombreArchivo: previa.nombreArchivo, aplicadoEn: previa.aplicadoEn } as const;
    }
    const [creada] = await tx
      .insert(cargaInicial)
      .values({
        nombreArchivo: datos.nombreArchivo,
        huellaArchivo: datos.huellaArchivo,
        huellaContenido: datos.huellaContenido,
        subidaPorId: datos.subidaPorId,
        resumen: { ...datos.resumen, hojas: datos.hojas ?? {} },
      })
      .returning({ id: cargaInicial.id });
    if (creada === undefined) {
      throw new Error("No se pudo crear la carga");
    }
    for (let desde = 0; desde < datos.filas.length; desde += filasPorBloque) {
      const bloque = datos.filas.slice(desde, desde + filasPorBloque);
      await tx.insert(cargaInicialFila).values(
        bloque.map((fila) => ({
          cargaId: creada.id,
          hoja: fila.hoja,
          numero: fila.numero,
          datosOriginales: fila.valores,
          resultado: fila.estado,
          problemas: fila.problemas,
        })),
      );
    }
    return { ok: true, cargaId: creada.id } as const;
  });
}
