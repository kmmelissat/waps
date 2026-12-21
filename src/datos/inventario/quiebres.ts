import { sql } from "drizzle-orm";
import { estadoDePedidoCancelado } from "@/config/estados";
import { compararQuiebres, evaluarQuiebre, type EvaluacionDeQuiebre } from "@/dominio/quiebres";
import { resolverReglaDeReorden, type ReglaDeReorden, type ReglaResuelta } from "@/dominio/reglas-de-reorden";
import type { Ejecutor } from "../cliente";
import { consultarExistencias } from "./consultas";

const milisegundosPorDia = 86_400_000;

export interface AjustesDeQuiebres {
  readonly diasDeVentana: number;
  readonly diasDeCobertura: number;
  readonly porDefecto: ReglaDeReorden;
}

export interface FilaDeQuiebre {
  readonly productoId: string;
  readonly sku: string;
  readonly producto: string;
  readonly categoria: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly disponible: number;
  readonly unidadesVendidas: number;
  readonly diasDeHistorial: number;
  readonly regla: ReglaResuelta;
  readonly evaluacion: EvaluacionDeQuiebre;
}

function clave(productoId: string, sucursalId: string): string {
  return `${productoId}|${sucursalId}`;
}

async function ventasPorProductoYSucursal(ejecutor: Ejecutor, desde: Date, hasta: Date): Promise<Map<string, number>> {
  const filas = await ejecutor.execute<{ producto_id: string; sucursal_id: string; vendidas: number }>(sql`
    select pl.producto_id, p.sucursal_id, sum(pl.cantidad)::int as vendidas
    from pedido_linea pl
    join pedido p on p.id = pl.pedido_id
    where p.estado <> ${estadoDePedidoCancelado}
      and exists (
        select 1 from transicion_de_estado t
        where t.entidad = 'pedido' and t.entidad_id = p.id and t.a = 'pagado'
          and t.creado_en >= ${desde.toISOString()}::timestamptz and t.creado_en < ${hasta.toISOString()}::timestamptz
      )
    group by pl.producto_id, p.sucursal_id
  `);
  return new Map(filas.map((fila) => [clave(fila.producto_id, fila.sucursal_id), fila.vendidas]));
}

async function primerMovimientoPorProductoYSucursal(ejecutor: Ejecutor): Promise<Map<string, Date>> {
  const filas = await ejecutor.execute<{ producto_id: string; sucursal_id: string; primero: Date | string }>(sql`
    select producto_id, sucursal_id, min(creado_en) as primero
    from movimiento_inventario
    group by producto_id, sucursal_id
  `);
  return new Map(filas.map((fila) => [clave(fila.producto_id, fila.sucursal_id), new Date(fila.primero)]));
}

export interface ReglasLeidas {
  readonly delProducto: Map<string, ReglaDeReorden>;
  readonly deLaCategoria: Map<string, ReglaDeReorden>;
  readonly dePertenencia: Map<string, { readonly categoriaId: string; readonly diasDelProveedor: number | null }>;
}

export async function reglasDeReorden(ejecutor: Ejecutor): Promise<ReglasLeidas> {
  const reglas = await ejecutor.execute<{ producto_id: string | null; categoria_id: string | null; dias: number; reserva: number }>(sql`
    select producto_id, categoria_id, dias_de_entrega_proveedor as dias, reserva from regla_de_reorden
  `);
  const productos = await ejecutor.execute<{ id: string; categoria_id: string; dias: number | null }>(sql`
    select p.id, p.categoria_id, pr.dias_de_entrega as dias
    from producto p left join proveedor pr on pr.id = p.proveedor_id
  `);
  const delProducto = new Map<string, ReglaDeReorden>();
  const deLaCategoria = new Map<string, ReglaDeReorden>();
  for (const regla of reglas) {
    const valores = { diasDeEntregaProveedor: regla.dias, reserva: regla.reserva };
    if (regla.producto_id !== null) {
      delProducto.set(regla.producto_id, valores);
    } else if (regla.categoria_id !== null) {
      deLaCategoria.set(regla.categoria_id, valores);
    }
  }
  return {
    delProducto,
    deLaCategoria,
    dePertenencia: new Map(productos.map((producto) => [producto.id, { categoriaId: producto.categoria_id, diasDelProveedor: producto.dias }])),
  };
}

/** Quiebres · Elegir la regla de reorden de un producto entre las leídas */
export function reglaDeUnProducto(reglas: ReglasLeidas, productoId: string, porDefecto: ReglaDeReorden): ReglaResuelta {
  const pertenencia = reglas.dePertenencia.get(productoId);
  return resolverReglaDeReorden({
    delProducto: reglas.delProducto.get(productoId) ?? null,
    deLaCategoria: pertenencia === undefined ? null : (reglas.deLaCategoria.get(pertenencia.categoriaId) ?? null),
    diasDelProveedor: pertenencia?.diasDelProveedor ?? null,
    porDefecto,
  });
}

/** Quiebres · Ver por producto y sucursal cuánto alcanza el stock y qué reponer, del más urgente al menos urgente */
export async function leerQuiebres(
  ejecutor: Ejecutor,
  filtro: { readonly sucursalesIds: readonly string[] | "todas"; readonly ahora: Date; readonly ajustes: AjustesDeQuiebres },
): Promise<FilaDeQuiebre[]> {
  const { ahora, ajustes } = filtro;
  if (filtro.sucursalesIds !== "todas" && filtro.sucursalesIds.length === 0) {
    return [];
  }
  const existencias = await consultarExistencias(ejecutor, filtro.sucursalesIds, ahora);
  const desde = new Date(ahora.getTime() - ajustes.diasDeVentana * milisegundosPorDia);
  const [ventas, primeros, reglas] = await Promise.all([ventasPorProductoYSucursal(ejecutor, desde, ahora), primerMovimientoPorProductoYSucursal(ejecutor), reglasDeReorden(ejecutor)]);
  const filas = existencias.map((existencia): FilaDeQuiebre => {
    const llave = clave(existencia.productoId, existencia.sucursalId);
    const regla = reglaDeUnProducto(reglas, existencia.productoId, ajustes.porDefecto);
    const primero = primeros.get(llave);
    const diasDeHistorial = primero === undefined ? 0 : Math.max(0, Math.floor((ahora.getTime() - primero.getTime()) / milisegundosPorDia));
    const unidadesVendidas = ventas.get(llave) ?? 0;
    const evaluacion = evaluarQuiebre({
      disponible: existencia.disponible,
      unidadesVendidas,
      diasDeVentana: ajustes.diasDeVentana,
      diasDeHistorial,
      diasDeEntregaProveedor: regla.diasDeEntregaProveedor,
      reserva: regla.reserva,
      diasDeCobertura: ajustes.diasDeCobertura,
    });
    return { productoId: existencia.productoId, sku: existencia.sku, producto: existencia.producto, categoria: existencia.categoria, sucursalId: existencia.sucursalId, sucursal: existencia.sucursal, disponible: existencia.disponible, unidadesVendidas, diasDeHistorial, regla, evaluacion };
  });
  return filas.sort((a, b) => compararQuiebres(a.evaluacion, b.evaluacion) || a.producto.localeCompare(b.producto) || a.sucursal.localeCompare(b.sucursal));
}
