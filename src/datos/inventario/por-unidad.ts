import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { CentavosNoNegativos, Condicion } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { movimientoInventario, unidad } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export interface DatosDeUnidad {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly identificador: string;
  readonly condicion: Condicion;
  readonly costoCentavos: CentavosNoNegativos;
}

/** Inventario · Recibir un equipo con su IMEI o serie */
export async function registrarEntradaDeUnidad(ejecutor: Ejecutor, datos: DatosDeUnidad): Promise<string> {
  return ejecutor.transaction(async (tx) => {
    const [creada] = await tx.insert(unidad).values(datos).returning({ id: unidad.id });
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
    });
    return creada.id;
  });
}

/** Inventario · Trasladar un equipo disponible a otra sucursal */
export async function trasladarUnidad(
  ejecutor: Ejecutor,
  unidadId: string,
  destinoId: string,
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
      },
      {
        tipo: "traslado_entrada",
        productoId: anterior.productoId,
        sucursalId: destinoId,
        unidadId,
        cantidad: 1,
        trasladoId,
      },
    ]);
    return { ok: true } as const;
  });
}
