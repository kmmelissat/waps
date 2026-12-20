import { and, eq, sql } from "drizzle-orm";
import { estadoDeCargaAplicada, estadosDeCarga } from "@/config/estados";
import { transicionPermitida } from "@/dominio/maquina-estados";
import type { Ejecutor } from "../cliente";
import { cargaInicial, transicionDeEstado } from "../esquema";
import { rechazo, type Rechazo } from "../inventario/resultado";

export interface CambioDeEstadoDeCarga {
  readonly id: string;
  readonly a: string;
  readonly usuarioId: string | null;
  readonly resumen?: unknown;
}

/** Cargas · Guardar el resumen y la huella de contenido de un borrador después de volver a revisarlo, sin cambiar su estado */
export async function guardarRevisionDeCarga(ejecutor: Ejecutor, revision: { readonly id: string; readonly resumen: unknown; readonly huellaContenido: string }): Promise<void> {
  await ejecutor.update(cargaInicial).set({ resumen: revision.resumen, huellaContenido: revision.huellaContenido }).where(and(eq(cargaInicial.id, revision.id), eq(cargaInicial.estado, "borrador")));
}

/** Cargas · Cambiar el estado de una carga inicial solo por caminos permitidos y dejarlo en su historial */
export async function cambiarEstadoDeCarga(ejecutor: Ejecutor, cambio: CambioDeEstadoDeCarga): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [actual] = await tx.select({ estado: cargaInicial.estado }).from(cargaInicial).where(eq(cargaInicial.id, cambio.id)).for("update");
    if (actual === undefined) {
      return rechazo("no_encontrado");
    }
    if (actual.estado === estadoDeCargaAplicada) {
      return rechazo("ya_aplicada");
    }
    if (!transicionPermitida(estadosDeCarga, actual.estado, cambio.a)) {
      return rechazo("transicion_no_permitida");
    }
    await tx
      .update(cargaInicial)
      .set({
        estado: cambio.a,
        ...(cambio.a === estadoDeCargaAplicada ? { aplicadoEn: sql`now()` } : {}),
        ...(cambio.resumen === undefined ? {} : { resumen: cambio.resumen }),
      })
      .where(and(eq(cargaInicial.id, cambio.id), eq(cargaInicial.estado, actual.estado)));
    await tx.insert(transicionDeEstado).values({ entidad: "carga", entidadId: cambio.id, de: actual.estado, a: cambio.a, usuarioId: cambio.usuarioId });
    return { ok: true } as const;
  });
}
