import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { estadoDePedidoCancelado, estadoDePedidoSinPagar, motivoDeVencimiento } from "@/config/estados";
import { cantidad, centavos } from "@/dominio/dinero";
import { limpiarReferencia } from "@/dominio/entregas";
import { esPedidoVencido } from "@/dominio/panel";
import { totalDeLinea, totalDelPedido } from "@/dominio/pedidos";
import type { Centavos } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { entrega, pedido, pedidoLinea, producto, sucursal, transicionDeEstado, unidad, usuario } from "../esquema";
import { vencerPedidosSegunPlazoDelComercio } from "./vencer-sin-pagar";

export type AlcanceDePedidos = readonly string[] | "todas";

const reglasDeVencimiento = { sinPagar: estadoDePedidoSinPagar, cancelado: estadoDePedidoCancelado, motivoDeVencimiento };

export interface FilaDePedido {
  readonly id: string;
  readonly codigo: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly clienteNombre: string;
  readonly estado: string;
  readonly total: Centavos;
  readonly cantidadDeLineas: number;
  readonly creadoEn: Date;
}

export interface LineaDeDetalle {
  readonly productoId: string;
  readonly sku: string;
  readonly producto: string;
  readonly identificador: string | null;
  readonly cantidad: number;
  readonly precioUnitario: Centavos;
  readonly subtotal: Centavos;
}

export interface CambioDelHistorial {
  readonly de: string | null;
  readonly a: string;
  readonly usuarioId: string | null;
  readonly autor: string | null;
  readonly motivo: string | null;
  readonly creadoEn: Date;
}

export interface FilaDePedidoDelPanel extends FilaDePedido {
  readonly vencido: boolean;
  readonly productos: readonly { readonly nombre: string; readonly cantidad: number }[];
}

export interface FiltroPorPartes {
  readonly alcance: AlcanceDePedidos;
  readonly estado?: string;
  readonly sucursalId?: string;
  readonly busqueda?: string;
  readonly limite: number;
  readonly despuesDe: string | null;
  readonly ahora: Date;
}

export interface ParteDePedidos {
  readonly filas: readonly FilaDePedidoDelPanel[];
  readonly siguiente: string | null;
}

export interface DetalleDePedido extends FilaDePedido {
  readonly vencido: boolean;
  readonly clienteTelefono: string | null;
  readonly lineas: readonly LineaDeDetalle[];
  readonly historial: readonly CambioDelHistorial[];
}

export interface FiltroDePedidos {
  readonly alcance: AlcanceDePedidos;
  readonly estado?: string;
  readonly ahora: Date;
}

function sinAcceso(alcance: AlcanceDePedidos): boolean {
  return alcance !== "todas" && alcance.length === 0;
}

function dentroDelAlcance(alcance: AlcanceDePedidos) {
  return alcance === "todas" ? undefined : inArray(pedido.sucursalId, [...alcance]);
}

/** Pedidos · Ver los pedidos de las sucursales a las que tengo acceso */
export async function listarPedidos(ejecutor: Ejecutor, filtro: FiltroDePedidos): Promise<FilaDePedido[]> {
  if (sinAcceso(filtro.alcance)) {
    return [];
  }
  await vencerPedidosSegunPlazoDelComercio(ejecutor, filtro.ahora);
  const pedidos = await ejecutor
    .select({
      id: pedido.id,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: sucursal.nombre,
      clienteNombre: pedido.clienteNombre,
      estado: pedido.estado,
      creadoEn: pedido.creadoEn,
    })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(and(dentroDelAlcance(filtro.alcance), filtro.estado === undefined ? undefined : eq(pedido.estado, filtro.estado)))
    .orderBy(desc(pedido.creadoEn), asc(pedido.codigo));
  if (pedidos.length === 0) {
    return [];
  }
  const lineas = await ejecutor
    .select({ pedidoId: pedidoLinea.pedidoId, precio: pedidoLinea.precioCentavos, cantidad: pedidoLinea.cantidad })
    .from(pedidoLinea)
    .where(
      inArray(
        pedidoLinea.pedidoId,
        pedidos.map((fila) => fila.id),
      ),
    );
  return pedidos.map((fila) => {
    const deEstePedido = lineas.filter((linea) => linea.pedidoId === fila.id);
    return {
      ...fila,
      total: totalDelPedido(deEstePedido.map((linea) => ({ precioUnitario: centavos(linea.precio), cantidad: cantidad(linea.cantidad) }))),
      cantidadDeLineas: deEstePedido.length,
    };
  });
}

const creadoEnAlMilisegundo = sql`date_trunc('milliseconds', ${pedido.creadoEn})`;

function productosDelPedido(lineas: readonly { readonly nombre: string; readonly precio: number; readonly cantidad: number }[]): { readonly nombre: string; readonly cantidad: number }[] {
  const porNombre = new Map<string, { cantidad: number; importe: number }>();
  for (const linea of lineas) {
    const acumulado = porNombre.get(linea.nombre) ?? { cantidad: 0, importe: 0 };
    porNombre.set(linea.nombre, { cantidad: acumulado.cantidad + linea.cantidad, importe: acumulado.importe + linea.precio * linea.cantidad });
  }
  return [...porNombre.entries()]
    .sort(([nombreA, a], [nombreB, b]) => b.importe - a.importe || nombreA.localeCompare(nombreB, "es"))
    .map(([nombre, { cantidad }]) => ({ nombre, cantidad }));
}

function leerCursor(cursor: string): { readonly fecha: string; readonly id: string } {
  const [fecha, id] = cursor.split("|");
  if (fecha === undefined || id === undefined || Number.isNaN(new Date(fecha).getTime())) {
    throw new RangeError("Cursor de pedidos inválido");
  }
  return { fecha, id };
}

/** Pedidos · Ver los pedidos de mis sucursales por partes, del más reciente al más antiguo */
export async function listarPedidosPorPartes(ejecutor: Ejecutor, filtro: FiltroPorPartes): Promise<ParteDePedidos> {
  if (sinAcceso(filtro.alcance)) {
    return { filas: [], siguiente: null };
  }
  await vencerPedidosSegunPlazoDelComercio(ejecutor, filtro.ahora);
  const cursor = filtro.despuesDe === null ? null : leerCursor(filtro.despuesDe);
  const textoBuscado = filtro.busqueda?.trim() ?? "";
  const patron = textoBuscado === "" ? null : `%${textoBuscado.replace(/[\\%_]/g, "\\$&")}%`;
  const leidos = await ejecutor
    .select({
      id: pedido.id,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: sucursal.nombre,
      clienteNombre: pedido.clienteNombre,
      estado: pedido.estado,
      creadoEn: pedido.creadoEn,
    })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(
      and(
        dentroDelAlcance(filtro.alcance),
        filtro.estado === undefined ? undefined : eq(pedido.estado, filtro.estado),
        filtro.sucursalId === undefined ? undefined : eq(pedido.sucursalId, filtro.sucursalId),
        patron === null ? undefined : or(ilike(pedido.clienteNombre, patron), ilike(pedido.codigo, patron)),
        cursor === null ? undefined : sql`(${creadoEnAlMilisegundo}, ${pedido.id}) < (${cursor.fecha}::timestamptz, ${cursor.id}::uuid)`,
      ),
    )
    .orderBy(desc(creadoEnAlMilisegundo), desc(pedido.id))
    .limit(filtro.limite + 1);
  const hayMas = leidos.length > filtro.limite;
  const pagina = hayMas ? leidos.slice(0, filtro.limite) : leidos;
  if (pagina.length === 0) {
    return { filas: [], siguiente: null };
  }
  const ids = pagina.map((fila) => fila.id);
  const lineas = await ejecutor
    .select({ pedidoId: pedidoLinea.pedidoId, precio: pedidoLinea.precioCentavos, cantidad: pedidoLinea.cantidad, nombre: producto.nombre })
    .from(pedidoLinea)
    .innerJoin(producto, eq(producto.id, pedidoLinea.productoId))
    .where(inArray(pedidoLinea.pedidoId, ids));
  const cancelaciones = await ejecutor
    .select({ pedidoId: transicionDeEstado.entidadId, de: transicionDeEstado.de, usuarioId: transicionDeEstado.usuarioId, motivo: transicionDeEstado.motivo })
    .from(transicionDeEstado)
    .where(and(eq(transicionDeEstado.entidad, "pedido"), eq(transicionDeEstado.a, estadoDePedidoCancelado), inArray(transicionDeEstado.entidadId, ids)));
  const filas = pagina.map((fila) => {
    const deEstePedido = lineas.filter((linea) => linea.pedidoId === fila.id);
    return {
      ...fila,
      total: totalDelPedido(deEstePedido.map((linea) => ({ precioUnitario: centavos(linea.precio), cantidad: cantidad(linea.cantidad) }))),
      cantidadDeLineas: deEstePedido.length,
      productos: productosDelPedido(deEstePedido),
      vencido: esPedidoVencido(fila.estado, cancelaciones.find((cambio) => cambio.pedidoId === fila.id), reglasDeVencimiento),
    };
  });
  const ultima = pagina[pagina.length - 1];
  return { filas, siguiente: hayMas && ultima !== undefined ? `${ultima.creadoEn.toISOString()}|${ultima.id}` : null };
}

/** Pedidos · Ver el detalle de un pedido con sus líneas y su historial */
export async function obtenerPedido(
  ejecutor: Ejecutor,
  datos: { readonly pedidoId: string; readonly alcance: AlcanceDePedidos; readonly ahora: Date },
): Promise<DetalleDePedido | null> {
  if (sinAcceso(datos.alcance)) {
    return null;
  }
  await vencerPedidosSegunPlazoDelComercio(ejecutor, datos.ahora);
  const [cabecera] = await ejecutor
    .select({
      id: pedido.id,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: sucursal.nombre,
      clienteNombre: pedido.clienteNombre,
      clienteTelefono: pedido.clienteTelefono,
      estado: pedido.estado,
      creadoEn: pedido.creadoEn,
    })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(and(eq(pedido.id, datos.pedidoId), dentroDelAlcance(datos.alcance)));
  if (cabecera === undefined) {
    return null;
  }
  const filas = await ejecutor
    .select({
      productoId: pedidoLinea.productoId,
      sku: producto.sku,
      producto: producto.nombre,
      identificador: unidad.identificador,
      cantidad: pedidoLinea.cantidad,
      precio: pedidoLinea.precioCentavos,
    })
    .from(pedidoLinea)
    .innerJoin(producto, eq(producto.id, pedidoLinea.productoId))
    .leftJoin(unidad, eq(unidad.id, pedidoLinea.unidadId))
    .where(eq(pedidoLinea.pedidoId, cabecera.id))
    .orderBy(asc(producto.nombre), asc(unidad.identificador));
  const lineas = filas.map((fila) => {
    const precioUnitario = centavos(fila.precio);
    return {
      productoId: fila.productoId,
      sku: fila.sku,
      producto: fila.producto,
      identificador: fila.identificador,
      cantidad: fila.cantidad,
      precioUnitario,
      subtotal: totalDeLinea({ precioUnitario, cantidad: cantidad(fila.cantidad) }),
    };
  });
  const historial = await ejecutor
    .select({ de: transicionDeEstado.de, a: transicionDeEstado.a, usuarioId: transicionDeEstado.usuarioId, autor: usuario.nombre, motivo: transicionDeEstado.motivo, creadoEn: transicionDeEstado.creadoEn })
    .from(transicionDeEstado)
    .leftJoin(usuario, eq(usuario.id, transicionDeEstado.usuarioId))
    .where(and(eq(transicionDeEstado.entidad, "pedido"), eq(transicionDeEstado.entidadId, cabecera.id)))
    .orderBy(asc(transicionDeEstado.creadoEn));
  return {
    ...cabecera,
    vencido: esPedidoVencido(cabecera.estado, historial.findLast((cambio) => cambio.a === estadoDePedidoCancelado), reglasDeVencimiento),
    total: totalDelPedido(lineas.map((linea) => ({ precioUnitario: linea.precioUnitario, cantidad: cantidad(linea.cantidad) }))),
    cantidadDeLineas: lineas.length,
    lineas,
    historial,
  };
}

export interface PedidoDeCliente {
  readonly id: string;
  readonly codigo: string;
  readonly estado: string;
  readonly vencido: boolean;
  readonly clienteNombre: string;
  readonly creadoEn: Date;
  readonly sucursal: { readonly codigo: string; readonly nombre: string };
  readonly entrega: { readonly direccion: string; readonly referencia: string | null; readonly estado: string } | null;
  readonly lineas: readonly { readonly producto: string; readonly cantidad: number; readonly precioUnitario: Centavos; readonly subtotal: Centavos }[];
  readonly total: Centavos;
  readonly historial: readonly { readonly a: string; readonly motivo: string | null; readonly creadoEn: Date }[];
}

/** Pedidos · Buscar el código y el token de un pedido ya creado con la misma clave de creación */
export async function buscarPedidoPorClave(ejecutor: Ejecutor, clave: string): Promise<{ readonly codigo: string; readonly token: string } | null> {
  const [fila] = await ejecutor
    .select({ codigo: pedido.codigo, token: pedido.tokenDeSeguimiento })
    .from(pedido)
    .where(eq(pedido.claveDeCreacion, clave));
  return fila === undefined || fila.token === null ? null : { codigo: fila.codigo, token: fila.token };
}

/** Pedidos · Encontrar un pedido por su código y su token de seguimiento */
export async function idDePedidoDeCliente(ejecutor: Ejecutor, codigo: string, token: string): Promise<string | null> {
  const [fila] = await ejecutor
    .select({ id: pedido.id })
    .from(pedido)
    .where(and(eq(pedido.codigo, codigo), eq(pedido.tokenDeSeguimiento, token)));
  return fila?.id ?? null;
}

/** Pedidos · Encontrar el teléfono y el enlace de un pedido por su código, para comprobar quién lo pide */
export async function buscarPedidoParaSeguimiento(
  ejecutor: Ejecutor,
  codigo: string,
): Promise<{ readonly id: string; readonly telefono: string | null; readonly token: string | null } | null> {
  const [fila] = await ejecutor
    .select({ id: pedido.id, telefono: pedido.clienteTelefono, token: pedido.tokenDeSeguimiento })
    .from(pedido)
    .where(eq(pedido.codigo, codigo));
  return fila ?? null;
}

/** Pedidos · Ver un pedido propio con su código y su token, sin datos internos */
export async function obtenerPedidoDeCliente(
  ejecutor: Ejecutor,
  datos: { readonly codigo: string; readonly token: string; readonly ahora: Date },
): Promise<PedidoDeCliente | null> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, datos.ahora);
  const [cabecera] = await ejecutor
    .select({
      id: pedido.id,
      codigo: pedido.codigo,
      estado: pedido.estado,
      clienteNombre: pedido.clienteNombre,
      creadoEn: pedido.creadoEn,
      sucursalCodigo: sucursal.codigo,
      sucursalNombre: sucursal.nombre,
    })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(and(eq(pedido.codigo, datos.codigo), eq(pedido.tokenDeSeguimiento, datos.token)));
  if (cabecera === undefined) {
    return null;
  }
  const filas = await ejecutor
    .select({ producto: producto.nombre, cantidad: pedidoLinea.cantidad, precio: pedidoLinea.precioCentavos })
    .from(pedidoLinea)
    .innerJoin(producto, eq(producto.id, pedidoLinea.productoId))
    .where(eq(pedidoLinea.pedidoId, cabecera.id))
    .orderBy(asc(producto.nombre));
  const lineas = filas.map((fila) => {
    const precioUnitario = centavos(fila.precio);
    return { producto: fila.producto, cantidad: fila.cantidad, precioUnitario, subtotal: totalDeLinea({ precioUnitario, cantidad: cantidad(fila.cantidad) }) };
  });
  const [paquete] = await ejecutor.select({ direccion: entrega.direccion, referencia: entrega.referencia, estado: entrega.estado }).from(entrega).where(eq(entrega.pedidoId, cabecera.id));
  const historial = await ejecutor
    .select({ de: transicionDeEstado.de, a: transicionDeEstado.a, usuarioId: transicionDeEstado.usuarioId, motivo: transicionDeEstado.motivo, creadoEn: transicionDeEstado.creadoEn })
    .from(transicionDeEstado)
    .where(and(eq(transicionDeEstado.entidad, "pedido"), eq(transicionDeEstado.entidadId, cabecera.id)))
    .orderBy(asc(transicionDeEstado.creadoEn));
  return {
    id: cabecera.id,
    codigo: cabecera.codigo,
    estado: cabecera.estado,
    vencido: esPedidoVencido(cabecera.estado, historial.findLast((cambio) => cambio.a === estadoDePedidoCancelado), reglasDeVencimiento),
    clienteNombre: cabecera.clienteNombre,
    creadoEn: cabecera.creadoEn,
    sucursal: { codigo: cabecera.sucursalCodigo, nombre: cabecera.sucursalNombre },
    entrega: paquete === undefined ? null : { direccion: paquete.direccion, referencia: limpiarReferencia(paquete.referencia), estado: paquete.estado },
    lineas,
    total: totalDelPedido(lineas.map((linea) => ({ precioUnitario: linea.precioUnitario, cantidad: cantidad(linea.cantidad) }))),
    historial: historial.map((cambio) => ({ a: cambio.a, motivo: cambio.motivo, creadoEn: cambio.creadoEn })),
  };
}

/** Pedidos · Saber si un pedido pertenece a una sucursal a la que tengo acceso */
export async function pedidoEstaEnElAlcance(ejecutor: Ejecutor, pedidoId: string, alcance: AlcanceDePedidos): Promise<boolean> {
  if (sinAcceso(alcance)) {
    return false;
  }
  const [fila] = await ejecutor
    .select({ id: pedido.id })
    .from(pedido)
    .where(and(eq(pedido.id, pedidoId), dentroDelAlcance(alcance)));
  return fila !== undefined;
}
