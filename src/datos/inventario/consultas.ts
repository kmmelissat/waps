import { sql } from "drizzle-orm";
import type { Ejecutor } from "../cliente";
import { vencerPedidosSegunPlazoDelComercio } from "../pedidos/vencer-sin-pagar";

export interface FilaDeExistencia {
  readonly productoId: string;
  readonly sku: string;
  readonly producto: string;
  readonly categoria: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly disponible: number;
  readonly reservada: number;
}

/** Inventario · Ver lo disponible y lo reservado por producto y sucursal */
export async function consultarExistencias(
  ejecutor: Ejecutor,
  sucursalesIds: readonly string[] | "todas",
  ahora: Date,
): Promise<FilaDeExistencia[]> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const filtro =
    sucursalesIds === "todas"
      ? sql`true`
      : sql`s.id in (${sql.join(
          sucursalesIds.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`;
  const resultado = await ejecutor.execute<{
    producto_id: string;
    sku: string;
    producto: string;
    categoria: string;
    sucursal_id: string;
    sucursal: string;
    disponible: number;
    reservada: number;
  }>(sql`
    select p.id as producto_id, p.sku, p.nombre as producto, c.nombre as categoria,
           s.id as sucursal_id, s.nombre as sucursal,
           case when c.rastreo = 'por_cantidad'
                then coalesce(e.cantidad - e.reservada, 0)
                else (select count(*) from unidad u where u.producto_id = p.id and u.sucursal_id = s.id and u.estado = 'disponible')
           end::int as disponible,
           case when c.rastreo = 'por_cantidad'
                then coalesce(e.reservada, 0)
                else (select count(*) from unidad u where u.producto_id = p.id and u.sucursal_id = s.id and u.estado = 'reservada')
           end::int as reservada
    from producto p
    join categoria c on c.id = p.categoria_id
    cross join sucursal s
    left join existencia e on e.producto_id = p.id and e.sucursal_id = s.id
    where ${filtro} and p.activo
    order by p.nombre, s.nombre
  `);
  return [...resultado].map((fila) => ({
    productoId: fila.producto_id,
    sku: fila.sku,
    producto: fila.producto,
    categoria: fila.categoria,
    sucursalId: fila.sucursal_id,
    sucursal: fila.sucursal,
    disponible: fila.disponible,
    reservada: fila.reservada,
  }));
}
