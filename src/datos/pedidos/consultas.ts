import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { cantidad, centavos } from "@/dominio/dinero";
import { totalDeLinea, totalDelPedido } from "@/dominio/pedidos";
import type { Centavos } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { pedido, pedidoLinea, producto, sucursal, transicionDeEstado, unidad } from "../esquema";
import { vencerPedidosSegunPlazoDelComercio } from "./vencer-sin-pagar";

export type AlcanceDePedidos = readonly string[] | "todas";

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
  readonly creadoEn: Date;
}

export interface DetalleDePedido extends FilaDePedido {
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
    .select({ de: transicionDeEstado.de, a: transicionDeEstado.a, usuarioId: transicionDeEstado.usuarioId, creadoEn: transicionDeEstado.creadoEn })
    .from(transicionDeEstado)
    .where(and(eq(transicionDeEstado.entidad, "pedido"), eq(transicionDeEstado.entidadId, cabecera.id)))
    .orderBy(asc(transicionDeEstado.creadoEn));
  return {
    ...cabecera,
    total: totalDelPedido(lineas.map((linea) => ({ precioUnitario: linea.precioUnitario, cantidad: cantidad(linea.cantidad) }))),
    cantidadDeLineas: lineas.length,
    lineas,
    historial,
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
