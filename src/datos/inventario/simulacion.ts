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

  const movimientos = await ejecutor.execute<{ producto_id: string; sucursal_id: string; cantidad: number; creado_en: Date | string }>(sql`
    select producto_id, sucursal_id, cantidad, creado_en
    from movimiento_inventario
    where creado_en < ${hastaIso}::timestamptz and ${soloSucursales}
  `);
  const ventas = await ejecutor.execute<{ producto_id: string; sucursal_id: string; cantidad: number; pagado_en: Date | string | null }>(sql`
    select pl.producto_id, p.sucursal_id, pl.cantidad,
      (select min(t.creado_en) from transicion_de_estado t where t.entidad = 'pedido' and t.entidad_id = p.id and t.a = 'pagado') as pagado_en
    from pedido_linea pl
    join pedido p on p.id = pl.pedido_id
    where p.estado <> ${estadoDePedidoCancelado} and ${soloSucursalesDePedido}
  `);

  const base = new Map<string, number>();
  const cambiosPorDia = new Map<string, number[]>();
  const ventasPorDia = new Map<string, number[]>();
  const cierre = new Map<string, number>();
  const primerosDias = new Map<string, number>();
  for (const movimiento of movimientos) {
    const llave = clave(movimiento.producto_id, movimiento.sucursal_id);
    cierre.set(llave, (cierre.get(llave) ?? 0) + movimiento.cantidad);
    const indice = indiceDeDia(movimiento.creado_en, inicio);
    primerosDias.set(llave, Math.min(primerosDias.get(llave) ?? dias, Math.max(0, indice)));
    if (indice < 0) {
      base.set(llave, (base.get(llave) ?? 0) + movimiento.cantidad);
    } else {
      const cambios = cambiosPorDia.get(llave) ?? new Array<number>(dias).fill(0);
      cambios[indice] = (cambios[indice] ?? 0) + movimiento.cantidad;
      cambiosPorDia.set(llave, cambios);
    }
  }
  for (const venta of ventas) {
    if (venta.pagado_en === null) {
      continue;
    }
    const indice = indiceDeDia(venta.pagado_en, inicio);
    if (indice < 0 || indice >= dias) {
      continue;
    }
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
