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
  if (sucursalesIds !== "todas" && sucursalesIds.length === 0) {
    return [];
  }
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

export interface ProductoVendible {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly rastreo: "por_cantidad" | "por_unidad";
  readonly precioCentavos: number;
  readonly disponible: number;
  readonly unidades: readonly { readonly id: string; readonly identificador: string }[];
}

/** Inventario · Ver los productos que una sucursal puede vender ahora, con precio y unidades */
export async function productosVendibles(ejecutor: Ejecutor, sucursalId: string, ahora: Date): Promise<ProductoVendible[]> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const productos = await ejecutor.execute<{
    id: string;
    sku: string;
    nombre: string;
    categoria: string;
    rastreo: "por_cantidad" | "por_unidad";
    precio: number;
    disponibles: number;
  }>(sql`
    select p.id, p.sku, p.nombre, c.nombre as categoria, c.rastreo, p.precio_centavos as precio,
           case when c.rastreo = 'por_cantidad'
                then coalesce((select e.cantidad - e.reservada from existencia e where e.producto_id = p.id and e.sucursal_id = ${sucursalId}::uuid), 0)
                else (select count(*) from unidad u where u.producto_id = p.id and u.sucursal_id = ${sucursalId}::uuid and u.estado = 'disponible')
           end::int as disponibles
    from producto p
    join categoria c on c.id = p.categoria_id
    where p.activo
    order by p.nombre
  `);
  const unidades = await ejecutor.execute<{ id: string; producto_id: string; identificador: string }>(sql`
    select u.id, u.producto_id, u.identificador
    from unidad u
    where u.sucursal_id = ${sucursalId}::uuid and u.estado = 'disponible'
    order by u.identificador
  `);
  return [...productos]
    .filter((fila) => fila.disponibles > 0)
    .map((fila) => ({
      id: fila.id,
      sku: fila.sku,
      nombre: fila.nombre,
      categoria: fila.categoria,
      rastreo: fila.rastreo,
      precioCentavos: fila.precio,
      disponible: fila.disponibles,
      unidades: [...unidades].filter((u) => u.producto_id === fila.id).map((u) => ({ id: u.id, identificador: u.identificador })),
    }));
}

/** Inventario · Elegir al azar una unidad disponible de un producto en una sucursal, para repartir la demanda */
export async function elegirUnidadDisponible(ejecutor: Ejecutor, productoId: string, sucursalId: string): Promise<string | null> {
  const [fila] = [
    ...(await ejecutor.execute<{ id: string }>(sql`
      select id from unidad
      where producto_id = ${productoId}::uuid and sucursal_id = ${sucursalId}::uuid and estado = 'disponible'
      order by random()
      limit 1
    `)),
  ];
  return fila?.id ?? null;
}

/** Inventario · Sumar lo que cuesta lo que hay en las sucursales a las que tengo acceso */
export async function valorEnInventarioACosto(ejecutor: Ejecutor, sucursalesIds: readonly string[] | "todas"): Promise<number> {
  if (sucursalesIds !== "todas" && sucursalesIds.length === 0) {
    return 0;
  }
  const ids = sucursalesIds === "todas" ? [] : sucursalesIds.map((id) => sql`${id}::uuid`);
  const deAccesorios = sucursalesIds === "todas" ? sql`true` : sql`e.sucursal_id in (${sql.join(ids, sql`, `)})`;
  const deEquipos = sucursalesIds === "todas" ? sql`true` : sql`u.sucursal_id in (${sql.join(ids, sql`, `)})`;
  const resultado = await ejecutor.execute<{ valor: string }>(sql`
    select (
      coalesce((select sum(e.cantidad::bigint * p.costo_promedio_centavos)
                from existencia e
                join producto p on p.id = e.producto_id
                join categoria c on c.id = p.categoria_id
                where c.rastreo = 'por_cantidad' and p.activo and ${deAccesorios}), 0)
      +
      coalesce((select sum(u.costo_centavos::bigint)
                from unidad u
                join producto p on p.id = u.producto_id
                where u.estado in ('disponible', 'reservada') and p.activo and ${deEquipos}), 0)
    )::text as valor
  `);
  return Number([...resultado][0]?.valor ?? 0);
}
