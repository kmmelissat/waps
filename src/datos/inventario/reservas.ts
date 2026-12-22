import { and, eq, sql } from "drizzle-orm";
import type { CantidadPositiva } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { existencia, movimientoInventario, pedido, pedidoLinea, reserva, unidad } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export interface DatosDeReservaPorCantidad {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: CantidadPositiva;
  readonly pedidoLineaId: string;
}

/** Pedidos · Reservar mercadería por cantidad sin vender de más */
export async function reservarPorCantidad(
  ejecutor: Ejecutor,
  datos: DatosDeReservaPorCantidad,
): Promise<{ readonly ok: true; readonly reservaId: string } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const apartadas = await tx
      .update(existencia)
      .set({ reservada: sql`${existencia.reservada} + ${datos.cantidad}`, actualizadoEn: sql`now()` })
      .where(
        and(
          eq(existencia.productoId, datos.productoId),
          eq(existencia.sucursalId, datos.sucursalId),
          sql`${existencia.cantidad} - ${existencia.reservada} >= ${datos.cantidad}`,
        ),
      )
      .returning({ productoId: existencia.productoId });
    if (apartadas.length === 0) {
      return rechazo("sin_stock");
    }
    const [creada] = await tx
      .insert(reserva)
      .values({
        productoId: datos.productoId,
        sucursalId: datos.sucursalId,
        cantidad: datos.cantidad,
        pedidoLineaId: datos.pedidoLineaId,
      })
      .returning({ id: reserva.id });
    if (creada === undefined) {
      throw new Error("No se pudo crear la reserva");
    }
    return { ok: true, reservaId: creada.id } as const;
  });
}

/** Pedidos · Reservar un equipo concreto sin venderlo dos veces */
export async function reservarUnidad(
  ejecutor: Ejecutor,
  unidadId: string,
  pedidoLineaId: string,
): Promise<{ readonly ok: true; readonly reservaId: string } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [apartada] = await tx
      .update(unidad)
      .set({ estado: "reservada", actualizadoEn: sql`now()` })
      .where(and(eq(unidad.id, unidadId), eq(unidad.estado, "disponible")))
      .returning({ productoId: unidad.productoId, sucursalId: unidad.sucursalId });
    if (apartada === undefined) {
      return rechazo("no_disponible");
    }
    const [creada] = await tx
      .insert(reserva)
      .values({
        productoId: apartada.productoId,
        sucursalId: apartada.sucursalId,
        unidadId,
        cantidad: 1,
        pedidoLineaId,
      })
      .returning({ id: reserva.id });
    if (creada === undefined) {
      throw new Error("No se pudo crear la reserva");
    }
    return { ok: true, reservaId: creada.id } as const;
  });
}

/** Pedidos · Liberar una reserva y devolver lo apartado al inventario */
export async function liberarReserva(ejecutor: Ejecutor, reservaId: string): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [liberada] = await tx
      .update(reserva)
      .set({ estado: "liberada", actualizadoEn: sql`now()` })
      .where(and(eq(reserva.id, reservaId), eq(reserva.estado, "activa")))
      .returning();
    if (liberada === undefined) {
      return rechazo("no_encontrado");
    }
    if (liberada.unidadId === null) {
      await tx
        .update(existencia)
        .set({ reservada: sql`${existencia.reservada} - ${liberada.cantidad}`, actualizadoEn: sql`now()` })
        .where(and(eq(existencia.productoId, liberada.productoId), eq(existencia.sucursalId, liberada.sucursalId)));
    } else {
      await tx
        .update(unidad)
        .set({ estado: "disponible", actualizadoEn: sql`now()` })
        .where(and(eq(unidad.id, liberada.unidadId), eq(unidad.estado, "reservada")));
    }
    return { ok: true } as const;
  });
}

/** Pedidos · Confirmar la venta de lo reservado y dar salida al inventario */
export async function consumirReserva(ejecutor: Ejecutor, reservaId: string, usuarioId: string | null): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [consumida] = await tx
      .update(reserva)
      .set({ estado: "consumida", actualizadoEn: sql`now()` })
      .where(and(eq(reserva.id, reservaId), eq(reserva.estado, "activa")))
      .returning();
    if (consumida === undefined) {
      return rechazo("no_encontrado");
    }
    if (consumida.unidadId === null) {
      await tx
        .update(existencia)
        .set({
          cantidad: sql`${existencia.cantidad} - ${consumida.cantidad}`,
          reservada: sql`${existencia.reservada} - ${consumida.cantidad}`,
          actualizadoEn: sql`now()`,
        })
        .where(and(eq(existencia.productoId, consumida.productoId), eq(existencia.sucursalId, consumida.sucursalId)));
    } else {
      await tx
        .update(unidad)
        .set({ estado: "vendida", actualizadoEn: sql`now()` })
        .where(eq(unidad.id, consumida.unidadId));
    }
    const [delPedido] = await tx
      .select({ id: pedido.id, codigo: pedido.codigo })
      .from(pedidoLinea)
      .innerJoin(pedido, eq(pedido.id, pedidoLinea.pedidoId))
      .where(eq(pedidoLinea.id, consumida.pedidoLineaId));
    if (delPedido === undefined) {
      throw new Error(`La reserva ${reservaId} no tiene pedido`);
    }
    await tx.insert(movimientoInventario).values({
      tipo: "salida",
      productoId: consumida.productoId,
      sucursalId: consumida.sucursalId,
      unidadId: consumida.unidadId,
      cantidad: -consumida.cantidad,
      pedidoId: delPedido.id,
      usuarioId,
      motivo: `Venta del pedido ${delPedido.codigo}`,
    });
    return { ok: true } as const;
  });
}

