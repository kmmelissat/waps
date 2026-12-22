import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { diasDeVigenciaDelEnlaceTerminado, estadosDeEntregaTerminada, reglasDeEntrega } from "@/config/entregas";
import { limpiarReferencia } from "@/dominio/entregas";
import { enlaceDeSeguimientoVigente } from "@/dominio/seguimiento";
import type { Ejecutor } from "../cliente";
import { entrega, pedido, sucursal, transicionDeEstado, usuario } from "../esquema";
import { vencerPedidosSegunPlazoDelComercio } from "../pedidos/vencer-sin-pagar";

export type DeQuien = { readonly sucursales: readonly string[] | "todas" } | { readonly repartidorId: string };

export interface FilaDeEntrega {
  readonly id: string;
  readonly estado: string;
  readonly direccion: string;
  readonly referencia: string | null;
  readonly token: string;
  readonly repartidorId: string | null;
  readonly repartidor: string | null;
  readonly pedidoId: string;
  readonly codigo: string;
  readonly estadoDePedido: string;
  readonly cliente: string;
  readonly telefono: string | null;
  readonly sucursal: string;
  readonly actualizadoEn: Date;
}

function filtroDe(de: DeQuien) {
  if ("repartidorId" in de) {
    return eq(entrega.repartidorId, de.repartidorId);
  }
  return de.sucursales === "todas" ? undefined : inArray(pedido.sucursalId, [...de.sucursales]);
}

/** Entregas · Ver las entregas de mis sucursales o las que tengo asignadas, de la más antigua a la más nueva */
export async function listarEntregas(ejecutor: Ejecutor, filtro: { readonly de: DeQuien; readonly ahora: Date }): Promise<FilaDeEntrega[]> {
  if ("sucursales" in filtro.de && filtro.de.sucursales !== "todas" && filtro.de.sucursales.length === 0) {
    return [];
  }
  await vencerPedidosSegunPlazoDelComercio(ejecutor, filtro.ahora);
  const filas = await ejecutor
    .select({
      id: entrega.id,
      estado: entrega.estado,
      direccion: entrega.direccion,
      referencia: entrega.referencia,
      token: entrega.tokenDeSeguimiento,
      repartidorId: entrega.repartidorId,
      repartidor: usuario.nombre,
      pedidoId: pedido.id,
      codigo: pedido.codigo,
      estadoDePedido: pedido.estado,
      cliente: pedido.clienteNombre,
      telefono: pedido.clienteTelefono,
      sucursal: sucursal.nombre,
      actualizadoEn: entrega.actualizadoEn,
    })
    .from(entrega)
    .innerJoin(pedido, eq(pedido.id, entrega.pedidoId))
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .leftJoin(usuario, eq(usuario.id, entrega.repartidorId))
    .where(filtroDe(filtro.de))
    .orderBy(asc(entrega.creadoEn), asc(entrega.id));
  return filas.map((fila) => ({ ...fila, referencia: limpiarReferencia(fila.referencia) }));
}

/** Entregas · Ver los repartidores a quienes puedo asignar una entrega */
export async function listarRepartidores(ejecutor: Ejecutor): Promise<{ readonly id: string; readonly nombre: string }[]> {
  return ejecutor
    .select({ id: usuario.id, nombre: usuario.nombre })
    .from(usuario)
    .where(and(eq(usuario.rol, "repartidor"), eq(usuario.activo, true)))
    .orderBy(asc(usuario.nombre));
}

/** Entregas · Ver los pedidos abiertos de mis sucursales que todavía no tienen entrega */
export async function listarPedidosSinEntrega(
  ejecutor: Ejecutor,
  alcance: readonly string[] | "todas",
): Promise<{ readonly id: string; readonly codigo: string; readonly cliente: string; readonly estado: string }[]> {
  if (alcance !== "todas" && alcance.length === 0) {
    return [];
  }
  return ejecutor
    .select({ id: pedido.id, codigo: pedido.codigo, cliente: pedido.clienteNombre, estado: pedido.estado })
    .from(pedido)
    .leftJoin(entrega, eq(entrega.pedidoId, pedido.id))
    .where(
      and(
        isNull(entrega.id),
        inArray(pedido.estado, [...reglasDeEntrega.pedidosQueAdmitenEntrega]),
        alcance === "todas" ? undefined : inArray(pedido.sucursalId, [...alcance]),
      ),
    )
    .orderBy(desc(pedido.creadoEn));
}

export interface SeguimientoDeEntrega {
  readonly codigo: string;
  readonly estado: string;
  readonly sucursal: string;
  readonly repartidor: string | null;
  readonly historial: readonly { readonly a: string; readonly creadoEn: Date }[];
}

/** Entregas · Ver en qué va una entrega con su enlace de seguimiento, sin datos del cliente */
export async function seguimientoPorToken(ejecutor: Ejecutor, token: string, ahora: Date): Promise<SeguimientoDeEntrega | null> {
  const [fila] = await ejecutor
    .select({ id: entrega.id, estado: entrega.estado, codigo: pedido.codigo, sucursal: sucursal.nombre, repartidor: usuario.nombre, actualizadoEn: entrega.actualizadoEn })
    .from(entrega)
    .innerJoin(pedido, eq(pedido.id, entrega.pedidoId))
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .leftJoin(usuario, eq(usuario.id, entrega.repartidorId))
    .where(eq(entrega.tokenDeSeguimiento, token));
  if (fila === undefined) {
    return null;
  }
  const historial = await ejecutor
    .select({ a: transicionDeEstado.a, creadoEn: transicionDeEstado.creadoEn })
    .from(transicionDeEstado)
    .where(and(eq(transicionDeEstado.entidad, "entrega"), eq(transicionDeEstado.entidadId, fila.id)))
    .orderBy(asc(transicionDeEstado.creadoEn));
  if (estadosDeEntregaTerminada.includes(fila.estado)) {
    const cierre = historial.findLast((cambio) => cambio.a === fila.estado);
    const terminadaEn = cierre?.creadoEn ?? fila.actualizadoEn;
    if (!enlaceDeSeguimientoVigente(terminadaEn, ahora, diasDeVigenciaDelEnlaceTerminado)) {
      return null;
    }
  }
  return { codigo: fila.codigo, estado: fila.estado, sucursal: fila.sucursal, repartidor: fila.repartidor, historial };
}
