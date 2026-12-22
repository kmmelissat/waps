import { and, eq } from "drizzle-orm";
import {
  estadoDePropuestaAbierta,
  estadoDePropuestaAprobada,
  estadoDePropuestaEjecutada,
  estadoDePropuestaFallida,
  estadoDePropuestaRechazada,
  estadoDePropuestaVencida,
} from "@/config/estados";
import { puedeDecidirPropuestas } from "@/dominio/permisos";
import type { Rol } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { propuestaAgente, usuario } from "../esquema";
import { rechazo, type Rechazo } from "../inventario/resultado";
import { cambiarEstadoDePropuesta } from "./cambiar-estado";
import { ejecutarPropuesta } from "./ejecutar";
import { transaccionOReversa } from "./reversa";

export interface DecisionDePropuesta {
  readonly propuestaId: string;
  readonly persona: { readonly id: string; readonly rol: Rol };
  readonly decision: "aprobar" | "rechazar";
  readonly motivo?: string;
  readonly ahora: Date;
}

export type ResultadoDeDecision =
  | { readonly ok: true; readonly estado: "ejecutada"; readonly resultado: unknown }
  | { readonly ok: true; readonly estado: "rechazada" }
  | { readonly ok: true; readonly estado: "fallida"; readonly motivoDeFallo: string }
  | Rechazo;

/** Agente · Aprobar o rechazar una propuesta; aprobar la ejecuta en la misma transacción y una segunda vez no hace nada */
export async function decidirPropuesta(ejecutor: Ejecutor, datos: DecisionDePropuesta): Promise<ResultadoDeDecision> {
  if (!puedeDecidirPropuestas(datos.persona.rol)) {
    return rechazo("sin_permiso");
  }
  return ejecutor.transaction(async (tx): Promise<ResultadoDeDecision> => {
    const [quien] = await tx
      .select({ id: usuario.id })
      .from(usuario)
      .where(and(eq(usuario.id, datos.persona.id), eq(usuario.rol, "dueno"), eq(usuario.activo, true)));
    if (quien === undefined) {
      return rechazo("sin_permiso");
    }
    const [propuesta] = await tx.select().from(propuestaAgente).where(eq(propuestaAgente.id, datos.propuestaId)).for("update");
    if (propuesta === undefined) {
      return rechazo("no_encontrado");
    }
    if (propuesta.propuestaPorId === quien.id) {
      return rechazo("sin_permiso");
    }
    if (propuesta.estado === estadoDePropuestaEjecutada) {
      return rechazo("ya_aplicada");
    }
    if (propuesta.estado !== estadoDePropuestaAbierta) {
      return rechazo("transicion_no_permitida");
    }
    if (propuesta.venceEn.getTime() <= datos.ahora.getTime()) {
      await cambiarEstadoDePropuesta(tx, { id: propuesta.id, a: estadoDePropuestaVencida, usuarioId: null, soloSiEstaEn: estadoDePropuestaAbierta });
      return rechazo("transicion_no_permitida");
    }
    if (datos.decision === "rechazar") {
      const cambio = await cambiarEstadoDePropuesta(tx, {
        id: propuesta.id,
        a: estadoDePropuestaRechazada,
        usuarioId: quien.id,
        soloSiEstaEn: estadoDePropuestaAbierta,
        ...(datos.motivo === undefined ? {} : { motivo: datos.motivo }),
      });
      return cambio.ok ? { ok: true, estado: "rechazada" } : cambio;
    }
    const aprobada = await cambiarEstadoDePropuesta(tx, {
      id: propuesta.id,
      a: estadoDePropuestaAprobada,
      usuarioId: quien.id,
      soloSiEstaEn: estadoDePropuestaAbierta,
    });
    if (!aprobada.ok) {
      return aprobada;
    }
    const efecto = await transaccionOReversa(tx, (sub) => ejecutarPropuesta(sub, propuesta, quien.id, datos.ahora));
    if (!efecto.ok) {
      await cambiarEstadoDePropuesta(tx, { id: propuesta.id, a: estadoDePropuestaFallida, usuarioId: quien.id, motivo: efecto.motivo });
      return { ok: true, estado: "fallida", motivoDeFallo: efecto.motivo };
    }
    await cambiarEstadoDePropuesta(tx, { id: propuesta.id, a: estadoDePropuestaEjecutada, usuarioId: quien.id, resultado: efecto.resultado });
    return { ok: true, estado: "ejecutada", resultado: efecto.resultado };
  });
}
