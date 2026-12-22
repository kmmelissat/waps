import { and, eq, inArray, sql } from "drizzle-orm";
import { efectoDePedidoEnReservas, estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { transicionPermitida, type MaquinaEstados } from "@/dominio/maquina-estados";
import type { Ejecutor, Transaccion } from "../cliente";
import { entrega, pedido, pedidoLinea, reserva, transicionDeEstado } from "../esquema";
import { consumirReserva, liberarReserva } from "../inventario/reservas";
import { rechazo, type Rechazo } from "../inventario/resultado";

export interface CambioDeEstado {
  readonly id: string;
  readonly a: string;
  readonly usuarioId: string | null;
  readonly soloSiEstaEn?: string;
  readonly soloDesde?: readonly string[];
  readonly motivo?: string;
  readonly exigeMotivoDesde?: readonly string[];
}

export interface CambioDePedido extends Omit<CambioDeEstado, "soloDesde"> {
  readonly soloDesde: readonly string[] | "cualquiera";
}

interface ReservasDelPedido {
  readonly lineas: readonly string[];
  readonly activas: readonly string[];
  readonly lineasSinReservaActiva: number;
}

async function reservasDelPedido(tx: Transaccion, pedidoId: string): Promise<ReservasDelPedido> {
  const lineas = await tx.select({ id: pedidoLinea.id }).from(pedidoLinea).where(eq(pedidoLinea.pedidoId, pedidoId));
  if (lineas.length === 0) {
    return { lineas: [], activas: [], lineasSinReservaActiva: 0 };
  }
  const activas = await tx
    .select({ id: reserva.id, lineaId: reserva.pedidoLineaId })
    .from(reserva)
    .where(
      and(
        eq(reserva.estado, "activa"),
        inArray(
          reserva.pedidoLineaId,
          lineas.map((linea) => linea.id),
        ),
      ),
    )
    .for("update");
  const lineasConReserva = new Set(activas.map((activa) => activa.lineaId));
  return {
    lineas: lineas.map((linea) => linea.id),
    activas: activas.map((activa) => activa.id),
    lineasSinReservaActiva: lineas.filter((linea) => !lineasConReserva.has(linea.id)).length,
  };
}

async function aplicarEfectoEnReservas(
  tx: Transaccion,
  efecto: "liberar" | "consumir",
  reservaIds: readonly string[],
  usuarioId: string | null,
): Promise<void> {
  for (const reservaId of reservaIds) {
    const resultado = efecto === "liberar" ? await liberarReserva(tx, reservaId) : await consumirReserva(tx, reservaId, usuarioId);
    if (!resultado.ok) {
      throw new Error(`No se pudo ${efecto} la reserva ${reservaId}: ${resultado.motivo}`);
    }
  }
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
    if (cambio.soloSiEstaEn !== undefined && actual.estado !== cambio.soloSiEstaEn) {
      return rechazo("transicion_no_permitida");
    }
    if (!transicionPermitida(maquina, actual.estado, cambio.a)) {
      return rechazo("transicion_no_permitida");
    }
    if (cambio.soloDesde !== undefined && !cambio.soloDesde.includes(actual.estado)) {
      return rechazo("sin_permiso");
    }
    const motivo = cambio.motivo?.trim() ?? "";
    if (motivo === "" && cambio.exigeMotivoDesde?.includes(actual.estado) === true) {
      return rechazo("motivo_requerido");
    }
    const efecto = entidad === "pedido" ? efectoDePedidoEnReservas[cambio.a] : undefined;
    const reservas = efecto === undefined ? undefined : await reservasDelPedido(tx, cambio.id);
    if (efecto === "consumir" && reservas !== undefined && reservas.lineasSinReservaActiva > 0) {
      return rechazo("reserva_no_vigente");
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
      motivo: motivo === "" ? null : motivo,
    });
    if (efecto !== undefined && reservas !== undefined) {
      await aplicarEfectoEnReservas(tx, efecto, reservas.activas, cambio.usuarioId);
    }
    return { ok: true } as const;
  });
}

/** Pedidos · Cambiar el estado de un pedido y mover sus reservas en la misma transacción */
export function cambiarEstadoDePedido(ejecutor: Ejecutor, cambio: CambioDePedido) {
  const { soloDesde, ...resto } = cambio;
  return cambiar(ejecutor, "pedido", estadosDePedido, soloDesde === "cualquiera" ? resto : { ...resto, soloDesde });
}

/** Entregas · Cambiar el estado de una entrega solo por caminos permitidos */
export function cambiarEstadoDeEntrega(ejecutor: Ejecutor, cambio: CambioDeEstado) {
  return cambiar(ejecutor, "entrega", estadosDeEntrega, cambio);
}

/** Entregas · Guardar el repartidor o la dirección de una entrega sin tocar su estado */
export async function guardarDatosDeEntrega(
  ejecutor: Ejecutor,
  entregaId: string,
  datos: { readonly repartidorId?: string | null; readonly direccion?: string; readonly referencia?: string | null },
): Promise<void> {
  await ejecutor
    .update(entrega)
    .set({ ...datos, actualizadoEn: sql`now()` })
    .where(eq(entrega.id, entregaId));
}
