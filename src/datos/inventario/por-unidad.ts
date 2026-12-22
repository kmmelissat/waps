import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { identificadorCumpleValidacion } from "@/dominio/identificador";
import type { CentavosNoNegativos, Condicion } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { categoria, movimientoInventario, producto, unidad } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export interface DatosDeUnidad {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly identificador: string;
  readonly condicion: Condicion;
  readonly costoCentavos: CentavosNoNegativos;
  readonly motivo?: string;
  readonly usuarioId?: string;
}

/** Inventario · Recibir un equipo con su IMEI o serie */
export async function registrarEntradaDeUnidad(
  ejecutor: Ejecutor,
  datos: DatosDeUnidad,
): Promise<{ readonly ok: true; readonly unidadId: string } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [categoriaDelProducto] = await tx
      .select({ rastreo: categoria.rastreo, validacion: categoria.validacionIdentificador })
      .from(producto)
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .where(eq(producto.id, datos.productoId));
    if (categoriaDelProducto === undefined) {
      return rechazo("no_encontrado");
    }
    if (categoriaDelProducto.rastreo !== "por_unidad") {
      return rechazo("rastreo_incorrecto");
    }
    if (!identificadorCumpleValidacion(categoriaDelProducto.validacion, datos.identificador)) {
      return rechazo("identificador_invalido");
    }
    const { motivo, usuarioId, ...datosDeLaUnidad } = datos;
    const [creada] = await tx.insert(unidad).values(datosDeLaUnidad).returning({ id: unidad.id });
    if (creada === undefined) {
      throw new Error("No se pudo crear la unidad");
    }
    await tx.insert(movimientoInventario).values({
      tipo: "entrada",
      productoId: datos.productoId,
      sucursalId: datos.sucursalId,
      unidadId: creada.id,
      cantidad: 1,
      costoUnitarioCentavos: datos.costoCentavos,
      motivo: motivo ?? null,
      usuarioId: usuarioId ?? null,
    });
    return { ok: true, unidadId: creada.id } as const;
  });
}

/** Inventario · Trasladar un equipo disponible a otra sucursal */
export async function trasladarUnidad(
  ejecutor: Ejecutor,
  unidadId: string,
  destinoId: string,
  usuarioId?: string,
): Promise<{ readonly ok: true } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [anterior] = await tx
      .select({ productoId: unidad.productoId, sucursalId: unidad.sucursalId })
      .from(unidad)
      .where(and(eq(unidad.id, unidadId), eq(unidad.estado, "disponible")))
      .for("update");
    if (anterior === undefined) {
      return rechazo("no_disponible");
    }
    if (anterior.sucursalId === destinoId) {
      return rechazo("mismo_origen_y_destino");
    }
    await tx
      .update(unidad)
      .set({ sucursalId: destinoId, actualizadoEn: sql`now()` })
      .where(eq(unidad.id, unidadId));
    const trasladoId = randomUUID();
    await tx.insert(movimientoInventario).values([
      {
        tipo: "traslado_salida",
        productoId: anterior.productoId,
        sucursalId: anterior.sucursalId,
        unidadId,
        cantidad: -1,
        trasladoId,
        usuarioId: usuarioId ?? null,
      },
      {
        tipo: "traslado_entrada",
        productoId: anterior.productoId,
        sucursalId: destinoId,
        unidadId,
        cantidad: 1,
        trasladoId,
        usuarioId: usuarioId ?? null,
      },
    ]);
    return { ok: true } as const;
  });
}
