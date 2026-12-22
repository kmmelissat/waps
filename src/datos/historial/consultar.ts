import { aliasedTable, and, desc, eq, gte, inArray, lt, lte, or, type SQL } from "drizzle-orm";
import type { TipoDeHistorial } from "@/config/textos-del-historial";
import type { Ejecutor } from "../cliente";
import { entrega, movimientoInventario, ordenDeCompra, pedido, producto, propuestaAgente, sucursal, transicionDeEstado, usuario } from "../esquema";

export interface FiltroDeHistorial {
  readonly desde?: Date | undefined;
  readonly hasta?: Date | undefined;
  readonly sucursalId?: string | undefined;
  readonly usuarioId?: string | undefined;
  readonly tipo?: TipoDeHistorial | undefined;
  readonly limite: number;
  readonly antesDe?: string | null | undefined;
}

export interface FilaDeHistorial {
  readonly id: string;
  readonly tipo: TipoDeHistorial;
  readonly detalle: string;
  readonly sucursal: string | null;
  readonly autor: string | null;
  readonly motivo: string | null;
  readonly creadoEn: Date;
}

export interface PaginaDeHistorial {
  readonly filas: readonly FilaDeHistorial[];
  readonly siguiente: string | null;
}

const entidadPorTipo: Readonly<Record<string, TipoDeHistorial>> = {
  pedido: "pedido",
  entrega: "entrega",
  propuesta: "agente",
  orden_de_compra: "compra",
  carga: "carga",
};

const tipoDeMovimiento: Readonly<Record<string, TipoDeHistorial>> = {
  entrada: "entrada",
  salida: "salida",
  traslado_salida: "traslado",
  traslado_entrada: "traslado",
  ajuste: "ajuste",
};

function movimientosDelTipo(tipo: TipoDeHistorial | undefined): SQL | undefined {
  if (tipo === undefined) {
    return undefined;
  }
  const guardados = Object.entries(tipoDeMovimiento)
    .filter(([, agrupado]) => agrupado === tipo)
    .map(([guardado]) => guardado);
  return inArray(movimientoInventario.tipo, guardados);
}

function entidadesDelTipo(tipo: TipoDeHistorial | undefined): SQL | undefined {
  if (tipo === undefined) {
    return undefined;
  }
  const guardadas = Object.entries(entidadPorTipo)
    .filter(([, agrupado]) => agrupado === tipo)
    .map(([guardada]) => guardada);
  return inArray(transicionDeEstado.entidad, guardadas);
}

async function leerMovimientos(ejecutor: Ejecutor, filtro: FiltroDeHistorial, limite: number): Promise<FilaDeHistorial[]> {
  const condiciones = [
    filtro.desde === undefined ? undefined : gte(movimientoInventario.creadoEn, filtro.desde),
    filtro.hasta === undefined ? undefined : lte(movimientoInventario.creadoEn, filtro.hasta),
    filtro.antesDe == null ? undefined : lt(movimientoInventario.creadoEn, new Date(filtro.antesDe)),
    filtro.sucursalId === undefined ? undefined : eq(movimientoInventario.sucursalId, filtro.sucursalId),
    filtro.usuarioId === undefined ? undefined : eq(movimientoInventario.usuarioId, filtro.usuarioId),
    movimientosDelTipo(filtro.tipo),
  ];
  const filas = await ejecutor
    .select({
      id: movimientoInventario.id,
      tipo: movimientoInventario.tipo,
      cantidad: movimientoInventario.cantidad,
      producto: producto.nombre,
      sucursal: sucursal.nombre,
      autor: usuario.nombre,
      motivo: movimientoInventario.motivo,
      creadoEn: movimientoInventario.creadoEn,
    })
    .from(movimientoInventario)
    .innerJoin(producto, eq(producto.id, movimientoInventario.productoId))
    .innerJoin(sucursal, eq(sucursal.id, movimientoInventario.sucursalId))
    .leftJoin(usuario, eq(usuario.id, movimientoInventario.usuarioId))
    .where(and(...condiciones))
    .orderBy(desc(movimientoInventario.creadoEn))
    .limit(limite + 1);
  return filas.map((fila) => ({
    id: fila.id,
    tipo: tipoDeMovimiento[fila.tipo] ?? ("ajuste" as const),
    detalle: `${fila.cantidad > 0 ? "+" : ""}${fila.cantidad} · ${fila.producto}`,
    sucursal: fila.sucursal,
    autor: fila.autor,
    motivo: fila.motivo,
    creadoEn: fila.creadoEn,
  }));
}

async function leerTransiciones(ejecutor: Ejecutor, filtro: FiltroDeHistorial, limite: number): Promise<FilaDeHistorial[]> {
  const pedidoDeEntrega = aliasedTable(pedido, "pedido_de_entrega");
  const condiciones = [
    filtro.desde === undefined ? undefined : gte(transicionDeEstado.creadoEn, filtro.desde),
    filtro.hasta === undefined ? undefined : lte(transicionDeEstado.creadoEn, filtro.hasta),
    filtro.antesDe == null ? undefined : lt(transicionDeEstado.creadoEn, new Date(filtro.antesDe)),
    filtro.usuarioId === undefined ? undefined : eq(transicionDeEstado.usuarioId, filtro.usuarioId),
    entidadesDelTipo(filtro.tipo),
    filtro.sucursalId === undefined
      ? undefined
      : or(
          eq(pedido.sucursalId, filtro.sucursalId),
          eq(pedidoDeEntrega.sucursalId, filtro.sucursalId),
          eq(ordenDeCompra.sucursalId, filtro.sucursalId),
          eq(propuestaAgente.sucursalOrigenId, filtro.sucursalId),
          eq(propuestaAgente.sucursalDestinoId, filtro.sucursalId),
        ),
  ];
  const filas = await ejecutor
    .select({
      id: transicionDeEstado.id,
      entidad: transicionDeEstado.entidad,
      de: transicionDeEstado.de,
      a: transicionDeEstado.a,
      motivo: transicionDeEstado.motivo,
      creadoEn: transicionDeEstado.creadoEn,
      autor: usuario.nombre,
      codigoDePedido: pedido.codigo,
      sucursalDePedido: pedido.sucursalId,
      codigoDeEntrega: pedidoDeEntrega.codigo,
      sucursalDeEntrega: pedidoDeEntrega.sucursalId,
      explicacion: propuestaAgente.explicacion,
      tipoDePropuesta: propuestaAgente.tipo,
      origenDePropuesta: propuestaAgente.sucursalOrigenId,
      destinoDePropuesta: propuestaAgente.sucursalDestinoId,
      sucursalDeOrden: ordenDeCompra.sucursalId,
    })
    .from(transicionDeEstado)
    .leftJoin(usuario, eq(usuario.id, transicionDeEstado.usuarioId))
    .leftJoin(pedido, and(eq(transicionDeEstado.entidad, "pedido"), eq(pedido.id, transicionDeEstado.entidadId)))
    .leftJoin(entrega, and(eq(transicionDeEstado.entidad, "entrega"), eq(entrega.id, transicionDeEstado.entidadId)))
    .leftJoin(pedidoDeEntrega, eq(pedidoDeEntrega.id, entrega.pedidoId))
    .leftJoin(propuestaAgente, and(eq(transicionDeEstado.entidad, "propuesta"), eq(propuestaAgente.id, transicionDeEstado.entidadId)))
    .leftJoin(ordenDeCompra, and(eq(transicionDeEstado.entidad, "orden_de_compra"), eq(ordenDeCompra.id, transicionDeEstado.entidadId)))
    .where(and(...condiciones))
    .orderBy(desc(transicionDeEstado.creadoEn))
    .limit(limite + 1);
  const nombres = new Map((await ejecutor.select({ id: sucursal.id, nombre: sucursal.nombre }).from(sucursal)).map((s) => [s.id, s.nombre]));
  const resultado: FilaDeHistorial[] = [];
  for (const fila of filas) {
    const tipo = entidadPorTipo[fila.entidad] ?? "carga";
    const sucursalId =
      fila.sucursalDePedido ?? fila.sucursalDeEntrega ?? fila.sucursalDeOrden ?? fila.origenDePropuesta ?? fila.destinoDePropuesta ?? null;
    const referencia = fila.codigoDePedido ?? fila.codigoDeEntrega;
    const cambio = `${fila.de ?? "nuevo"} → ${fila.a}`;
    resultado.push({
      id: fila.id,
      tipo,
      detalle: referencia === null ? (fila.tipoDePropuesta === null ? cambio : `${fila.tipoDePropuesta}: ${cambio}`) : `${referencia}: ${cambio}`,
      sucursal: sucursalId === null ? null : (nombres.get(sucursalId) ?? null),
      autor: fila.autor,
      motivo: fila.motivo ?? fila.explicacion,
      creadoEn: fila.creadoEn,
    });
  }
  return resultado;
}

/** Historial · Listar movimientos, cambios de estado y decisiones del agente, del más nuevo al más viejo */
export async function consultarHistorial(ejecutor: Ejecutor, filtro: FiltroDeHistorial): Promise<PaginaDeHistorial> {
  const hayMovimientos = filtro.tipo === undefined || ["entrada", "salida", "traslado", "ajuste"].includes(filtro.tipo);
  const hayTransiciones = filtro.tipo === undefined || !["entrada", "salida", "traslado", "ajuste"].includes(filtro.tipo);
  const [movimientos, transiciones] = await Promise.all([
    hayMovimientos ? leerMovimientos(ejecutor, filtro, filtro.limite) : Promise.resolve([]),
    hayTransiciones ? leerTransiciones(ejecutor, filtro, filtro.limite) : Promise.resolve([]),
  ]);
  const todas = [...movimientos, ...transiciones].sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime());
  const filas = todas.slice(0, filtro.limite);
  const ultima = filas[filas.length - 1];
  return { filas, siguiente: todas.length > filtro.limite && ultima !== undefined ? ultima.creadoEn.toISOString() : null };
}
