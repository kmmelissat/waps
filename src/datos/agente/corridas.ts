import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { Ejecutor } from "../cliente";
import { corridaAgente } from "../esquema";

export interface CierreDeCorrida {
  readonly completa: boolean;
  readonly llamadasAlModelo: number;
  readonly llamadasAHerramientas: number;
  readonly tokensDeEntrada: number;
  readonly tokensDeSalida: number;
  readonly costoCentavos: number;
  readonly usoIa: boolean;
  readonly motivoSinIa: string | null;
}

/** Agente · Abrir una corrida de revisión */
export async function iniciarCorrida(ejecutor: Ejecutor): Promise<string> {
  const [fila] = await ejecutor.insert(corridaAgente).values({ usoIa: false, motivoSinIa: "en curso" }).returning({ id: corridaAgente.id });
  if (fila === undefined) {
    throw new Error("No se pudo abrir la corrida");
  }
  return fila.id;
}

/** Agente · Cerrar una corrida con sus pasos, tokens y costo */
export async function cerrarCorrida(ejecutor: Ejecutor, corridaId: string, cierre: CierreDeCorrida): Promise<void> {
  await ejecutor
    .update(corridaAgente)
    .set({ ...cierre, fin: sql`now()` })
    .where(and(eq(corridaAgente.id, corridaId)));
}

/** Agente · Sumar el gasto de API de las corridas iniciadas en un rango, para el tope diario */
export async function gastoDeApiEntre(ejecutor: Ejecutor, desde: Date, hasta: Date): Promise<number> {
  const [fila] = await ejecutor
    .select({ total: sql<number>`coalesce(sum(${corridaAgente.costoCentavos}), 0)::int` })
    .from(corridaAgente)
    .where(and(gte(corridaAgente.inicio, desde), lt(corridaAgente.inicio, hasta)));
  return fila?.total ?? 0;
}
