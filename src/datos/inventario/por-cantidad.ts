import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { costoPromedioPonderado } from "@/dominio/costo-promedio";
import { cantidad as crearCantidad, centavos } from "@/dominio/dinero";
import type { Ejecutor, Transaccion } from "../cliente";
import { existencia, movimientoInventario, producto } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export interface DatosDeEntrada {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: number;
  readonly costoUnitarioCentavos: number;
  readonly motivo?: string;
}

export interface DatosDeSalida {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: number;
  readonly motivo?: string;
}

export interface DatosDeTraslado {
  readonly productoId: string;
  readonly origenId: string;
  readonly destinoId: string;
  readonly cantidad: number;
}

async function sumarExistencia(tx: Transaccion, productoId: string, sucursalId: string, cantidad: number) {
  await tx
    .insert(existencia)
    .values({ productoId, sucursalId, cantidad })
    .onConflictDoUpdate({
      target: [existencia.productoId, existencia.sucursalId],
      set: { cantidad: sql`${existencia.cantidad} + ${cantidad}`, actualizadoEn: sql`now()` },
    });
}

export async function descontarExistenciaLibre(
  tx: Transaccion,
  productoId: string,
  sucursalId: string,
  cantidad: number,
): Promise<boolean> {
  const filas = await tx
    .update(existencia)
    .set({ cantidad: sql`${existencia.cantidad} - ${cantidad}`, actualizadoEn: sql`now()` })
    .where(
      and(
        eq(existencia.productoId, productoId),
        eq(existencia.sucursalId, sucursalId),
        sql`${existencia.cantidad} - ${existencia.reservada} >= ${cantidad}`,
      ),
    )
    .returning({ productoId: existencia.productoId });
  return filas.length === 1;
}

async function recalcularCostoPromedio(tx: Transaccion, productoId: string, entrada: DatosDeEntrada) {
  const [fila] = await tx
    .select({ costo: producto.costoPromedioCentavos })
    .from(producto)
    .where(eq(producto.id, productoId))
    .for("update");
  const [total] = await tx
    .select({ suma: sql<number>`coalesce(sum(${existencia.cantidad}), 0)::int` })
    .from(existencia)
    .where(eq(existencia.productoId, productoId));
  const nuevoCosto = costoPromedioPonderado(
    { cantidad: crearCantidad(total?.suma ?? 0), costoUnitario: centavos(fila?.costo ?? 0) },
    { cantidad: crearCantidad(entrada.cantidad), costoUnitario: centavos(entrada.costoUnitarioCentavos) },
  );
  await tx
    .update(producto)
    .set({ costoPromedioCentavos: nuevoCosto, actualizadoEn: sql`now()` })
    .where(eq(producto.id, productoId));
}

/** Inventario · Recibir mercadería por cantidad en una sucursal */
export async function registrarEntradaPorCantidad(ejecutor: Ejecutor, entrada: DatosDeEntrada): Promise<void> {
  await ejecutor.transaction(async (tx) => {
    await recalcularCostoPromedio(tx, entrada.productoId, entrada);
    await sumarExistencia(tx, entrada.productoId, entrada.sucursalId, entrada.cantidad);
    await tx.insert(movimientoInventario).values({
      tipo: "entrada",
      productoId: entrada.productoId,
      sucursalId: entrada.sucursalId,
      cantidad: entrada.cantidad,
      costoUnitarioCentavos: entrada.costoUnitarioCentavos,
      motivo: entrada.motivo ?? null,
    });
  });
}

/** Inventario · Dar salida a mercadería por cantidad sin tocar lo reservado */
export async function registrarSalidaPorCantidad(
  ejecutor: Ejecutor,
  salida: DatosDeSalida,
): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    if (!(await descontarExistenciaLibre(tx, salida.productoId, salida.sucursalId, salida.cantidad))) {
      return rechazo("sin_stock");
    }
    await tx.insert(movimientoInventario).values({
      tipo: "salida",
      productoId: salida.productoId,
      sucursalId: salida.sucursalId,
      cantidad: -salida.cantidad,
      motivo: salida.motivo ?? null,
    });
    return { ok: true } as const;
  });
}

/** Inventario · Trasladar mercadería por cantidad entre sucursales */
export async function trasladarPorCantidad(
  ejecutor: Ejecutor,
  traslado: DatosDeTraslado,
): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    if (!(await descontarExistenciaLibre(tx, traslado.productoId, traslado.origenId, traslado.cantidad))) {
      return rechazo("sin_stock");
    }
    const trasladoId = randomUUID();
    await sumarExistencia(tx, traslado.productoId, traslado.destinoId, traslado.cantidad);
    await tx.insert(movimientoInventario).values([
      {
        tipo: "traslado_salida",
        productoId: traslado.productoId,
        sucursalId: traslado.origenId,
        cantidad: -traslado.cantidad,
        trasladoId,
      },
      {
        tipo: "traslado_entrada",
        productoId: traslado.productoId,
        sucursalId: traslado.destinoId,
        cantidad: traslado.cantidad,
        trasladoId,
      },
    ]);
    return { ok: true } as const;
  });
}
