import { eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import type { Ejecutor } from "../cliente";
import { producto, proveedor } from "../esquema";

export interface SuministroLeido {
  readonly productoId: string;
  readonly proveedorId: string | null;
  readonly proveedor: string | null;
  readonly costoPromedioCentavos: number;
}

export interface ProductoDescuadradoLeido {
  readonly productoId: string;
  readonly producto: string;
}

/** Agente · Ver el proveedor y el costo promedio de cada producto activo */
export async function leerSuministros(ejecutor: Ejecutor): Promise<SuministroLeido[]> {
  return ejecutor
    .select({
      productoId: producto.id,
      proveedorId: proveedor.id,
      proveedor: proveedor.nombre,
      costoPromedioCentavos: producto.costoPromedioCentavos,
    })
    .from(producto)
    .leftJoin(proveedor, eq(proveedor.id, producto.proveedorId))
    .where(eq(producto.activo, true));
}

/** Agente · Ver los productos cuyas existencias o reservas no cuadran con sus movimientos y reservas */
export async function leerProductosDescuadrados(ejecutor: Ejecutor): Promise<ProductoDescuadradoLeido[]> {
  const filas = await ejecutor.execute<{ producto_id: string; nombre: string }>(sql`
    select p.id as producto_id, p.nombre
    from producto p
    where exists (
      select 1
      from existencia e
      where e.producto_id = p.id
        and (
          e.cantidad <> coalesce((select sum(m.cantidad) from movimiento_inventario m
                                  where m.producto_id = e.producto_id and m.sucursal_id = e.sucursal_id and m.unidad_id is null), 0)
          or e.reservada <> coalesce((select sum(r.cantidad) from reserva r
                                      where r.producto_id = e.producto_id and r.sucursal_id = e.sucursal_id
                                        and r.unidad_id is null and r.estado = 'activa'), 0)
        )
    )
    order by p.id
  `);
  return [...filas].map((fila) => ({ productoId: fila.producto_id, producto: fila.nombre }));
}
