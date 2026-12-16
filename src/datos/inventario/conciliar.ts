import { sql } from "drizzle-orm";
import type { Ejecutor } from "../cliente";

export interface Discrepancia {
  readonly tipo: "existencia_vs_movimientos" | "reservada_vs_reservas" | "unidad_vs_movimientos" | "unidad_vs_reserva";
  readonly detalle: string;
}

function filasDe<T>(resultado: unknown): T[] {
  return [...(resultado as Iterable<T>)];
}

/** Inventario · Comprobar que las existencias cuadran con los movimientos */
export async function conciliar(ejecutor: Ejecutor): Promise<Discrepancia[]> {
  const existencias = filasDe<{ producto_id: string; sucursal_id: string; guardada: number; calculada: number }>(
    await ejecutor.execute(sql`
      select coalesce(e.producto_id, m.producto_id) as producto_id,
             coalesce(e.sucursal_id, m.sucursal_id) as sucursal_id,
             coalesce(e.cantidad, 0)::int as guardada,
             coalesce(m.suma, 0)::int as calculada
      from existencia e
      full outer join (
        select producto_id, sucursal_id, sum(cantidad) as suma
        from movimiento_inventario
        where unidad_id is null
        group by producto_id, sucursal_id
      ) m on m.producto_id = e.producto_id and m.sucursal_id = e.sucursal_id
      where coalesce(e.cantidad, 0) <> coalesce(m.suma, 0)
    `),
  );

  const reservadas = filasDe<{ producto_id: string; sucursal_id: string; guardada: number; calculada: number }>(
    await ejecutor.execute(sql`
      select coalesce(e.producto_id, r.producto_id) as producto_id,
             coalesce(e.sucursal_id, r.sucursal_id) as sucursal_id,
             coalesce(e.reservada, 0)::int as guardada,
             coalesce(r.suma, 0)::int as calculada
      from existencia e
      full outer join (
        select producto_id, sucursal_id, sum(cantidad) as suma
        from reserva
        where unidad_id is null and estado = 'activa'
        group by producto_id, sucursal_id
      ) r on r.producto_id = e.producto_id and r.sucursal_id = e.sucursal_id
      where coalesce(e.reservada, 0) <> coalesce(r.suma, 0)
    `),
  );

  const unidades = filasDe<{ id: string; esperado: number; total: number; en_sucursal: number }>(
    await ejecutor.execute(sql`
      select u.id,
             (case when u.estado in ('disponible', 'reservada') then 1 else 0 end)::int as esperado,
             coalesce((select sum(m.cantidad) from movimiento_inventario m where m.unidad_id = u.id), 0)::int as total,
             coalesce((select sum(m.cantidad) from movimiento_inventario m
                       where m.unidad_id = u.id and m.sucursal_id = u.sucursal_id), 0)::int as en_sucursal
      from unidad u
      where coalesce((select sum(m.cantidad) from movimiento_inventario m where m.unidad_id = u.id), 0)
              <> (case when u.estado in ('disponible', 'reservada') then 1 else 0 end)
         or coalesce((select sum(m.cantidad) from movimiento_inventario m
                      where m.unidad_id = u.id and m.sucursal_id = u.sucursal_id), 0)
              <> (case when u.estado in ('disponible', 'reservada') then 1 else 0 end)
    `),
  );

  const reservasDeUnidad = filasDe<{ id: string; estado: string; activas: number }>(
    await ejecutor.execute(sql`
      select u.id, u.estado,
             (select count(*) from reserva r where r.unidad_id = u.id and r.estado = 'activa')::int as activas
      from unidad u
      where (u.estado = 'reservada') <> ((select count(*) from reserva r where r.unidad_id = u.id and r.estado = 'activa') = 1)
    `),
  );

  return [
    ...existencias.map((fila) => ({
      tipo: "existencia_vs_movimientos" as const,
      detalle: `producto ${fila.producto_id} sucursal ${fila.sucursal_id}: guardada ${fila.guardada}, según movimientos ${fila.calculada}`,
    })),
    ...reservadas.map((fila) => ({
      tipo: "reservada_vs_reservas" as const,
      detalle: `producto ${fila.producto_id} sucursal ${fila.sucursal_id}: reservada ${fila.guardada}, según reservas activas ${fila.calculada}`,
    })),
    ...unidades.map((fila) => ({
      tipo: "unidad_vs_movimientos" as const,
      detalle: `unidad ${fila.id}: esperado ${fila.esperado}, total de movimientos ${fila.total}, en su sucursal ${fila.en_sucursal}`,
    })),
    ...reservasDeUnidad.map((fila) => ({
      tipo: "unidad_vs_reserva" as const,
      detalle: `unidad ${fila.id} en estado ${fila.estado} con ${fila.activas} reservas activas`,
    })),
  ];
}
