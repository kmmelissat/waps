import { sql } from "drizzle-orm";
import { estadoDePedidoCancelado } from "@/config/estados";
import { simularQuiebres, type ResultadoDeSimulacion } from "@/dominio/simulacion-de-quiebres";
import type { Ejecutor } from "../cliente";
import { reglaDeUnProducto, reglasDeReorden, type AjustesDeQuiebres } from "./quiebres";

const milisegundosPorDia = 86_400_000;

export interface SerieDeProducto {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly stockPorDia: readonly number[];
  readonly ventasPorDia: readonly number[];
  readonly stockAlCierre: number;
  readonly primerDia: number;
}

interface FiltroDeSeries {
  readonly sucursalesIds: readonly string[] | "todas";
  readonly hasta: Date;
  readonly dias: number;
}

function clave(productoId: string, sucursalId: string): string {
  return `${productoId}|${sucursalId}`;
}

function partirClave(llave: string): [string, string] {
  const [productoId = "", sucursalId = ""] = llave.split("|");
  return [productoId, sucursalId];
}

function indiceDeDia(momento: Date | string, inicio: number): number {
  return Math.floor((new Date(momento).getTime() - inicio) / milisegundosPorDia);
}

/** Quiebres · Reconstruir el stock y las ventas de cada día pasado por producto y sucursal */
export async function reconstruirSeries(ejecutor: Ejecutor, filtro: FiltroDeSeries): Promise<SerieDeProducto[]> {
  if (filtro.sucursalesIds !== "todas" && filtro.sucursalesIds.length === 0) {
    return [];
  }
  const { hasta, dias } = filtro;
  const inicio = hasta.getTime() - dias * milisegundosPorDia;
  const hastaIso = hasta.toISOString();
  const soloSucursales =
    filtro.sucursalesIds === "todas" ? sql`true` : sql`sucursal_id in (${sql.join(filtro.sucursalesIds.map((id) => sql`${id}::uuid`), sql`, `)})`;
  const soloSucursalesDePedido =
    filtro.sucursalesIds === "todas" ? sql`true` : sql`p.sucursal_id in (${sql.join(filtro.sucursalesIds.map((id) => sql`${id}::uuid`), sql`, `)})`;

  const inicioIso = new Date(inicio).toISOString();

  const resumen = await ejecutor.execute<{ producto_id: string; sucursal_id: string; cierre: number; base: number; primero: Date | string }>(sql`
    select producto_id, sucursal_id,
      sum(cantidad)::int as cierre,
      (coalesce(sum(cantidad) filter (where creado_en < ${inicioIso}::timestamptz), 0))::int as base,
      min(creado_en) as primero
    from movimiento_inventario
    where creado_en < ${hastaIso}::timestamptz and ${soloSucursales}
    group by producto_id, sucursal_id
  `);
  const enVentana = await ejecutor.execute<{ producto_id: string; sucursal_id: string; cantidad: number; creado_en: Date | string }>(sql`
    select producto_id, sucursal_id, sum(cantidad)::int as cantidad, date_trunc('milliseconds', min(creado_en)) as creado_en
    from movimiento_inventario
    where creado_en >= ${inicioIso}::timestamptz and creado_en < ${hastaIso}::timestamptz and ${soloSucursales}
    group by producto_id, sucursal_id, floor(extract(epoch from (creado_en - ${inicioIso}::timestamptz)) / 86400)
  `);
  const ventas = await ejecutor.execute<{ producto_id: string; sucursal_id: string; cantidad: number; pagado_en: Date | string }>(sql`
    select pl.producto_id, p.sucursal_id, sum(pl.cantidad)::int as cantidad, date_trunc('milliseconds', min(pagos.pagado_en)) as pagado_en
    from pedido_linea pl
    join pedido p on p.id = pl.pedido_id
    join lateral (
      select min(t.creado_en) as pagado_en from transicion_de_estado t
      where t.entidad = 'pedido' and t.entidad_id = p.id and t.a = 'pagado'
    ) pagos on pagos.pagado_en >= ${inicioIso}::timestamptz and pagos.pagado_en < ${hastaIso}::timestamptz
    where p.estado <> ${estadoDePedidoCancelado} and ${soloSucursalesDePedido}
    group by pl.producto_id, p.sucursal_id, floor(extract(epoch from (pagos.pagado_en - ${inicioIso}::timestamptz)) / 86400)
  `);

  const base = new Map<string, number>();
  const cambiosPorDia = new Map<string, number[]>();
  const ventasPorDia = new Map<string, number[]>();
  const cierre = new Map<string, number>();
  const primerosDias = new Map<string, number>();
  for (const fila of resumen) {
    const llave = clave(fila.producto_id, fila.sucursal_id);
    cierre.set(llave, fila.cierre);
    base.set(llave, fila.base);
    primerosDias.set(llave, Math.min(dias, Math.max(0, indiceDeDia(fila.primero, inicio))));
  }
  for (const fila of enVentana) {
    const llave = clave(fila.producto_id, fila.sucursal_id);
    const indice = indiceDeDia(fila.creado_en, inicio);
    const cambios = cambiosPorDia.get(llave) ?? new Array<number>(dias).fill(0);
    cambios[indice] = (cambios[indice] ?? 0) + fila.cantidad;
    cambiosPorDia.set(llave, cambios);
  }
  for (const venta of ventas) {
    const indice = indiceDeDia(venta.pagado_en, inicio);
    const llave = clave(venta.producto_id, venta.sucursal_id);
    const total = ventasPorDia.get(llave) ?? new Array<number>(dias).fill(0);
    total[indice] = (total[indice] ?? 0) + venta.cantidad;
    ventasPorDia.set(llave, total);
  }

  const series: SerieDeProducto[] = [];
  for (const [llave, stockAlCierre] of cierre) {
    const [productoId, sucursalId] = partirClave(llave);
    const cambios = cambiosPorDia.get(llave) ?? new Array<number>(dias).fill(0);
    let acumulado = base.get(llave) ?? 0;
    const stockPorDia: number[] = [];
    for (let indice = 0; indice < dias; indice += 1) {
      stockPorDia.push(acumulado);
      acumulado += cambios[indice] ?? 0;
    }
    series.push({ productoId, sucursalId, stockPorDia, ventasPorDia: ventasPorDia.get(llave) ?? new Array<number>(dias).fill(0), stockAlCierre, primerDia: primerosDias.get(llave) ?? 0 });
  }
  return series;
}

/** Quiebres · Simular con el historial real y la regla de reorden de cada producto */
export async function simularConHistorial(
  ejecutor: Ejecutor,
  filtro: FiltroDeSeries & { readonly ajustes: AjustesDeQuiebres },
): Promise<ResultadoDeSimulacion> {
  const total = { aciertos: 0, falsasAlarmas: 0, noDetectados: 0, silenciosCorrectos: 0, diasEvaluados: 0 };
  const series = await reconstruirSeries(ejecutor, filtro);
  if (series.length === 0) {
    return total;
  }
  const reglas = await reglasDeReorden(ejecutor);
  const { ajustes } = filtro;
  for (const serie of series) {
    const regla = reglaDeUnProducto(reglas, serie.productoId, ajustes.porDefecto);
    const resultado = simularQuiebres({
      stockPorDia: serie.stockPorDia.slice(serie.primerDia),
      ventasPorDia: serie.ventasPorDia.slice(serie.primerDia),
      diasDeVentana: ajustes.diasDeVentana,
      diasDeEntregaProveedor: regla.diasDeEntregaProveedor,
      reserva: regla.reserva,
      diasDeCobertura: ajustes.diasDeCobertura,
    });
    total.aciertos += resultado.aciertos;
    total.falsasAlarmas += resultado.falsasAlarmas;
    total.noDetectados += resultado.noDetectados;
    total.silenciosCorrectos += resultado.silenciosCorrectos;
    total.diasEvaluados += resultado.diasEvaluados;
  }
  return total;
}
