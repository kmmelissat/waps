import { and, eq } from "drizzle-orm";
import type { Ejecutor } from "../cliente";
import { categoria, existencia, movimientoInventario, producto } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export interface DatosDeAjuste {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidadNueva: number;
  readonly motivo: string;
  readonly usuarioId?: string;
}

/** Inventario · Ajustar la existencia de un producto por cantidad con su motivo */
export async function ajustarPorCantidad(ejecutor: Ejecutor, ajuste: DatosDeAjuste): Promise<{ readonly ok: true } | Rechazo> {
  const motivo = ajuste.motivo.trim();
  if (motivo === "") {
    return rechazo("motivo_requerido");
  }
  if (!Number.isInteger(ajuste.cantidadNueva) || ajuste.cantidadNueva < 0) {
    return rechazo("linea_invalida");
  }
  return ejecutor.transaction(async (tx) => {
    const [rastreo] = await tx
      .select({ rastreo: categoria.rastreo })
      .from(producto)
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .where(eq(producto.id, ajuste.productoId));
    if (rastreo === undefined) {
      return rechazo("no_encontrado");
    }
    if (rastreo.rastreo !== "por_cantidad") {
      return rechazo("rastreo_incorrecto");
    }
    await tx.insert(existencia).values({ productoId: ajuste.productoId, sucursalId: ajuste.sucursalId, cantidad: 0 }).onConflictDoNothing();
    const [actual] = await tx
      .select({ cantidad: existencia.cantidad, reservada: existencia.reservada })
      .from(existencia)
      .where(and(eq(existencia.productoId, ajuste.productoId), eq(existencia.sucursalId, ajuste.sucursalId)))
      .for("update");
    if (actual === undefined) {
      return rechazo("no_encontrado");
    }
    if (ajuste.cantidadNueva === actual.cantidad) {
      return rechazo("ya_aplicada");
    }
    if (ajuste.cantidadNueva < actual.reservada) {
      return rechazo("sin_stock");
    }
    await tx
      .update(existencia)
      .set({ cantidad: ajuste.cantidadNueva, actualizadoEn: new Date() })
      .where(and(eq(existencia.productoId, ajuste.productoId), eq(existencia.sucursalId, ajuste.sucursalId)));
    await tx.insert(movimientoInventario).values({
      tipo: "ajuste",
      productoId: ajuste.productoId,
      sucursalId: ajuste.sucursalId,
      cantidad: ajuste.cantidadNueva - actual.cantidad,
      motivo,
      usuarioId: ajuste.usuarioId ?? null,
    });
    return { ok: true } as const;
  });
}
