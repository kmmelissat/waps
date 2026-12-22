import { sql } from "drizzle-orm";
import type { Ejecutor } from "../cliente";

export const motivoDeReposicion = "reposición";

export interface ReposicionFechada {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly en: Date;
}

/** Inventario · Fechar en el pasado las entradas, las reposiciones y las salidas por entrega de una base de demostración */
export async function fecharMovimientos(
  ejecutor: Ejecutor,
  datos: { readonly entradasIniciales: Date; readonly reposiciones: readonly ReposicionFechada[] },
): Promise<void> {
  await ejecutor.transaction(async (tx) => {
    await tx.execute(sql`
      update movimiento_inventario m
      set creado_en = t.creado_en
      from reserva r
      join pedido_linea pl on pl.id = r.pedido_linea_id
      join transicion_de_estado t on t.entidad = 'pedido' and t.entidad_id = pl.pedido_id and t.a = 'entregado'
      where m.tipo = 'salida' and (m.pedido_id is not null or m.motivo = 'venta')
        and r.estado = 'consumida'
        and r.actualizado_en = m.creado_en
        and r.producto_id = m.producto_id
        and r.sucursal_id = m.sucursal_id
        and r.unidad_id is not distinct from m.unidad_id
        and r.cantidad = -m.cantidad
    `);
    await tx.execute(sql`
      update movimiento_inventario
      set creado_en = ${datos.entradasIniciales.toISOString()}::timestamptz
      where tipo = 'entrada' and motivo is distinct from ${motivoDeReposicion}
    `);
    for (const reposicion of datos.reposiciones) {
      await tx.execute(sql`
        update movimiento_inventario
        set creado_en = ${reposicion.en.toISOString()}::timestamptz
        where tipo = 'entrada' and motivo = ${motivoDeReposicion}
          and producto_id = ${reposicion.productoId}::uuid and sucursal_id = ${reposicion.sucursalId}::uuid
      `);
    }
  });
}
