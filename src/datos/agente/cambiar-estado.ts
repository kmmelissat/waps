import { and, eq, sql } from "drizzle-orm";
import {
  estadoDePropuestaAprobada,
  estadoDePropuestaEjecutada,
  estadoDePropuestaFallida,
  estadoDePropuestaRechazada,
  estadosDePropuesta,
} from "@/config/estados";
import { transicionPermitida } from "@/dominio/maquina-estados";
import type { Ejecutor } from "../cliente";
import { propuestaAgente, transicionDeEstado } from "../esquema";
import { rechazo, type Rechazo } from "../inventario/resultado";

export interface CambioDeEstadoDePropuesta {
  readonly id: string;
  readonly a: string;
  readonly usuarioId: string | null;
  readonly soloSiEstaEn?: string;
  readonly motivo?: string;
  readonly resultado?: unknown;
}

/** Agente · Cambiar el estado de una propuesta solo por caminos permitidos y dejarlo en su historial */
export async function cambiarEstadoDePropuesta(
  ejecutor: Ejecutor,
  cambio: CambioDeEstadoDePropuesta,
): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [actual] = await tx
      .select({ estado: propuestaAgente.estado })
      .from(propuestaAgente)
      .where(eq(propuestaAgente.id, cambio.id))
      .for("update");
    if (actual === undefined) {
      return rechazo("no_encontrado");
    }
    if (cambio.soloSiEstaEn !== undefined && actual.estado !== cambio.soloSiEstaEn) {
      return rechazo("transicion_no_permitida");
    }
    if (!transicionPermitida(estadosDePropuesta, actual.estado, cambio.a)) {
      return rechazo("transicion_no_permitida");
    }
    const decide = cambio.a === estadoDePropuestaAprobada || cambio.a === estadoDePropuestaRechazada;
    if (decide && cambio.usuarioId === null) {
      return rechazo("sin_permiso");
    }
    const motivo = cambio.motivo?.trim() ?? "";
    if (cambio.a === estadoDePropuestaFallida && motivo === "") {
      return rechazo("motivo_requerido");
    }
    await tx
      .update(propuestaAgente)
      .set({
        estado: cambio.a,
        actualizadoEn: sql`now()`,
        ...(decide ? { decididaPorId: cambio.usuarioId, decididaEn: sql`now()` } : {}),
        ...(cambio.a === estadoDePropuestaFallida ? { motivoDeFallo: motivo } : {}),
        ...(cambio.a === estadoDePropuestaEjecutada ? { resultado: cambio.resultado ?? {} } : {}),
      })
      .where(and(eq(propuestaAgente.id, cambio.id), eq(propuestaAgente.estado, actual.estado)));
    await tx.insert(transicionDeEstado).values({
      entidad: "propuesta",
      entidadId: cambio.id,
      de: actual.estado,
      a: cambio.a,
      usuarioId: cambio.usuarioId,
      motivo: motivo === "" ? null : motivo,
    });
    return { ok: true } as const;
  });
}
