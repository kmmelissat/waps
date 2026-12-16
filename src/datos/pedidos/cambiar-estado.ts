import { and, eq, sql } from "drizzle-orm";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { transicionPermitida, type MaquinaEstados } from "@/dominio/maquina-estados";
import type { Ejecutor } from "../cliente";
import { entrega, pedido, transicionDeEstado } from "../esquema";
import { rechazo, type Rechazo } from "../inventario/resultado";

export interface CambioDeEstado {
  readonly id: string;
  readonly a: string;
  readonly usuarioId: string | null;
}

async function cambiar(
  ejecutor: Ejecutor,
  entidad: "pedido" | "entrega",
  maquina: MaquinaEstados,
  cambio: CambioDeEstado,
): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const tabla = entidad === "pedido" ? pedido : entrega;
    const [actual] = await tx.select({ estado: tabla.estado }).from(tabla).where(eq(tabla.id, cambio.id)).for("update");
    if (actual === undefined) {
      return rechazo("no_encontrado");
    }
    if (!transicionPermitida(maquina, actual.estado, cambio.a)) {
      return rechazo("transicion_no_permitida");
    }
    await tx
      .update(tabla)
      .set({ estado: cambio.a, actualizadoEn: sql`now()` })
      .where(and(eq(tabla.id, cambio.id), eq(tabla.estado, actual.estado)));
    await tx.insert(transicionDeEstado).values({
      entidad,
      entidadId: cambio.id,
      de: actual.estado,
      a: cambio.a,
      usuarioId: cambio.usuarioId,
    });
    return { ok: true } as const;
  });
}

/** Pedidos · Cambiar el estado de un pedido solo por caminos permitidos */
export function cambiarEstadoDePedido(ejecutor: Ejecutor, cambio: CambioDeEstado) {
  return cambiar(ejecutor, "pedido", estadosDePedido, cambio);
}

/** Entregas · Cambiar el estado de una entrega solo por caminos permitidos */
export function cambiarEstadoDeEntrega(ejecutor: Ejecutor, cambio: CambioDeEstado) {
  return cambiar(ejecutor, "entrega", estadosDeEntrega, cambio);
}
