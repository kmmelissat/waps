import { and, eq, inArray, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { costoPromedioPonderado } from "@/dominio/costo-promedio";
import { cantidad as crearCantidad, centavos } from "@/dominio/dinero";
import type { CantidadPositiva, CentavosNoNegativos } from "@/dominio/tipos";
import type { Ejecutor, Transaccion } from "../cliente";
import { categoria, existencia, movimientoInventario, producto } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export interface DatosDeEntrada {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: CantidadPositiva;
  readonly costoUnitarioCentavos: CentavosNoNegativos;
  readonly motivo?: string;
  readonly cargaId?: string;
  readonly usuarioId?: string;
}

export interface DatosDeSalida {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: CantidadPositiva;
  readonly motivo?: string;
  readonly usuarioId?: string;
}

export interface DatosDeTraslado {
  readonly productoId: string;
  readonly origenId: string;
  readonly destinoId: string;
  readonly cantidad: CantidadPositiva;
  readonly usuarioId?: string;
}

async function sumarExistencia(tx: Transaccion, productoId: string, sucursalId: string, cantidad: CantidadPositiva) {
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
  cantidad: CantidadPositiva,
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

async function bloquearExistenciasEnOrden(tx: Transaccion, productoId: string, sucursalesIds: readonly string[]) {
  await tx
    .insert(existencia)
    .values(sucursalesIds.map((sucursalId) => ({ productoId, sucursalId, cantidad: 0 })))
    .onConflictDoNothing();
  await tx
    .select({ sucursalId: existencia.sucursalId })
    .from(existencia)
    .where(and(eq(existencia.productoId, productoId), inArray(existencia.sucursalId, [...sucursalesIds])))
    .orderBy(existencia.sucursalId)
    .for("update");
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
    { cantidad: entrada.cantidad, costoUnitario: entrada.costoUnitarioCentavos },
  );
  await tx
    .update(producto)
    .set({ costoPromedioCentavos: nuevoCosto, actualizadoEn: sql`now()` })
    .where(eq(producto.id, productoId));
}

/** Inventario · Recibir mercadería por cantidad dentro de una transacción que ya está abierta */
export async function recibirPorCantidadEn(
  tx: Transaccion,
  entrada: DatosDeEntrada,
): Promise<{ readonly ok: true; readonly movimientoId: string } | Rechazo> {
  const [categoriaDelProducto] = await tx
    .select({ rastreo: categoria.rastreo })
    .from(producto)
    .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
    .where(eq(producto.id, entrada.productoId));
  if (categoriaDelProducto === undefined) {
    return rechazo("no_encontrado");
  }
  if (categoriaDelProducto.rastreo !== "por_cantidad") {
    return rechazo("rastreo_incorrecto");
  }
  await recalcularCostoPromedio(tx, entrada.productoId, entrada);
  await sumarExistencia(tx, entrada.productoId, entrada.sucursalId, entrada.cantidad);
  const [movimiento] = await tx
    .insert(movimientoInventario)
    .values({
      tipo: "entrada",
      productoId: entrada.productoId,
      sucursalId: entrada.sucursalId,
      cantidad: entrada.cantidad,
      costoUnitarioCentavos: entrada.costoUnitarioCentavos,
      motivo: entrada.motivo ?? null,
      cargaId: entrada.cargaId ?? null,
      usuarioId: entrada.usuarioId ?? null,
    })
    .returning({ id: movimientoInventario.id });
  if (movimiento === undefined) {
    throw new Error("No se pudo registrar el movimiento de entrada");
  }
  return { ok: true, movimientoId: movimiento.id } as const;
}

/** Inventario · Recibir mercadería por cantidad en una sucursal */
export async function registrarEntradaPorCantidad(
  ejecutor: Ejecutor,
  entrada: DatosDeEntrada,
): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const resultado = await recibirPorCantidadEn(tx, entrada);
    return resultado.ok ? ({ ok: true } as const) : resultado;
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
      cantidad: -Number(salida.cantidad),
      motivo: salida.motivo ?? null,
      usuarioId: salida.usuarioId ?? null,
    });
    return { ok: true } as const;
  });
}

/** Inventario · Trasladar mercadería por cantidad entre sucursales */
export async function trasladarPorCantidad(
  ejecutor: Ejecutor,
  traslado: DatosDeTraslado,
): Promise<{ readonly ok: true } | Rechazo> {
  if (traslado.origenId === traslado.destinoId) {
    return rechazo("mismo_origen_y_destino");
  }
  return ejecutor.transaction(async (tx) => {
    await bloquearExistenciasEnOrden(tx, traslado.productoId, [traslado.origenId, traslado.destinoId]);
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
        cantidad: -Number(traslado.cantidad),
        trasladoId,
        usuarioId: traslado.usuarioId ?? null,
      },
      {
        tipo: "traslado_entrada",
        productoId: traslado.productoId,
        sucursalId: traslado.destinoId,
        cantidad: traslado.cantidad,
        trasladoId,
        usuarioId: traslado.usuarioId ?? null,
      },
    ]);
    return { ok: true } as const;
  });
}
