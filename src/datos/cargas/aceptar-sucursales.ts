import { eq } from "drizzle-orm";
import { z } from "zod";
import { sucursalesSugeridasDe, type SucursalConocida, type SucursalSugerida } from "@/dominio/carga-sucursales";
import { resumirCarga, type FilaValidada, type ResumenDeCarga } from "@/dominio/carga-validacion";
import type { Ejecutor } from "../cliente";
import { cargaInicial, cargaInicialFila } from "../esquema";
import { revisarFilas, type HojaDeCarga } from "./aplicar";
import { guardarRevisionDeCarga } from "./cambiar-estado";
import { esquemaDeResumen } from "./consultas";
import { huellaDelContenido } from "./huella-de-contenido";

export interface DatosParaAceptarSucursales {
  readonly cargaId: string;
  readonly usuarioId: string;
  readonly hojas: Readonly<Record<string, HojaDeCarga>>;
  readonly sucursales: readonly SucursalConocida[];
  readonly nuevas: ReadonlyMap<string, string>;
}

const valoresDeFila = z.record(z.string(), z.string());

export type ResultadoDeAceptarSucursales =
  | { readonly ok: true; readonly resumen: ResumenDeCarga; readonly sucursalesPorConfirmar: readonly SucursalSugerida[] }
  | { readonly ok: false; readonly motivo: "no_encontrado" | "no_es_borrador" };

/** Cargas · Guardar las sucursales que el dueño confirmó y volver a revisar las filas guardadas de un borrador, sin volver a subir el archivo */
export async function aceptarSucursalesEnCarga(ejecutor: Ejecutor, datos: DatosParaAceptarSucursales): Promise<ResultadoDeAceptarSucursales> {
  return ejecutor.transaction(async (tx) => {
    const [carga] = await tx.select({ estado: cargaInicial.estado, resumen: cargaInicial.resumen }).from(cargaInicial).where(eq(cargaInicial.id, datos.cargaId)).for("update");
    if (carga === undefined) {
      return { ok: false, motivo: "no_encontrado" } as const;
    }
    if (carga.estado !== "borrador") {
      return { ok: false, motivo: "no_es_borrador" } as const;
    }
    const anterior = esquemaDeResumen.parse(carga.resumen);
    const aceptadas = new Map([...Object.entries(anterior.sucursalesAceptadas), ...datos.nuevas]);
    const filas = await tx.select().from(cargaInicialFila).where(eq(cargaInicialFila.cargaId, datos.cargaId)).orderBy(cargaInicialFila.hoja, cargaInicialFila.numero);
    const revisadas = await revisarFilas(tx, filas, { cargaId: datos.cargaId, usuarioId: datos.usuarioId, hojas: datos.hojas, sucursales: datos.sucursales, sucursalesAceptadas: aceptadas });
    const validadas: FilaValidada[] = [];
    for (const fila of filas) {
      const validada = revisadas.get(fila.id);
      if (validada === undefined) {
        throw new Error("La revisión no devolvió una fila");
      }
      validadas.push(validada);
      await tx.update(cargaInicialFila).set({ resultado: validada.estado, problemas: validada.problemas }).where(eq(cargaInicialFila.id, fila.id));
    }
    const resumen = resumirCarga(validadas);
    await guardarRevisionDeCarga(tx, {
      id: datos.cargaId,
      resumen: { ...anterior, ...resumen, sucursalesAceptadas: Object.fromEntries(aceptadas) },
      huellaContenido: huellaDelContenido(validadas),
    });
    const sucursalesPorConfirmar = sucursalesSugeridasDe(
      filas.map((fila) => ({ valores: valoresDeFila.parse(fila.datosOriginales), problemas: revisadas.get(fila.id)?.problemas ?? [] })),
      datos.sucursales,
    );
    return { ok: true, resumen, sucursalesPorConfirmar } as const;
  });
}
