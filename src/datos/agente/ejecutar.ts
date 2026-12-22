import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { estadoDePedidoCancelado } from "@/config/estados";
import { esquemaPropuesta } from "@/dominio/agente/propuestas";
import { cantidadPositiva } from "@/dominio/dinero";
import type { Transaccion } from "../cliente";
import { categoria, entrega, producto, proveedor, sucursal, unidad, usuario } from "../esquema";
import { trasladarPorCantidad } from "../inventario/por-cantidad";
import { trasladarUnidad } from "../inventario/por-unidad";
import { cambiarEstadoDeEntrega, cambiarEstadoDePedido, guardarDatosDeEntrega } from "../pedidos/cambiar-estado";
import { crearOrdenDeCompra } from "./ordenes";

const milisegundosPorDia = 24 * 60 * 60 * 1000;

export const esquemaCancelarPedido = z.strictObject({
  tipo: z.literal("cancelar_pedido"),
  pedidoId: z.string().min(1),
  motivo: z.string().min(1).optional(),
});

export const esquemaReasignarEntrega = z.strictObject({
  tipo: z.literal("reasignar_entrega"),
  entregaId: z.string().min(1),
  repartidorId: z.string().min(1),
});

export type ResultadoDeEjecucion = { readonly ok: true; readonly resultado: unknown } | { readonly ok: false; readonly motivo: string };

const fallo = (motivo: string): ResultadoDeEjecucion => ({ ok: false, motivo });

async function compra(tx: Transaccion, propuestaId: string, datos: unknown, aprobadorId: string, ahora: Date): Promise<ResultadoDeEjecucion> {
  const analizado = esquemaPropuesta.safeParse(datos);
  if (!analizado.success || analizado.data.tipo !== "compra") {
    return fallo("datos_invalidos");
  }
  const compraPropuesta = analizado.data;
  const [existente] = await tx
    .select({ dias: proveedor.diasDeEntrega })
    .from(proveedor)
    .innerJoin(producto, eq(producto.id, compraPropuesta.productoId))
    .innerJoin(sucursal, eq(sucursal.id, compraPropuesta.sucursalId))
    .where(eq(proveedor.id, compraPropuesta.proveedorId));
  if (existente === undefined) {
    return fallo("no_encontrado");
  }
  const orden = await crearOrdenDeCompra(tx, {
    propuestaId,
    proveedorId: compraPropuesta.proveedorId,
    productoId: compraPropuesta.productoId,
    sucursalId: compraPropuesta.sucursalId,
    cantidad: compraPropuesta.cantidad,
    costoUnitarioCentavos: compraPropuesta.costoUnitario,
    costoEstimadoCentavos: compraPropuesta.costoTotal,
    fechaEsperada: new Date(ahora.getTime() + existente.dias * milisegundosPorDia),
    creadaPorId: aprobadorId,
  });
  return { ok: true, resultado: { ordenId: orden.ordenId } };
}

async function traslado(tx: Transaccion, datos: unknown, aprobadorId: string): Promise<ResultadoDeEjecucion> {
  const analizado = esquemaPropuesta.safeParse(datos);
  if (!analizado.success || analizado.data.tipo !== "traslado") {
    return fallo("datos_invalidos");
  }
  const { productoId, origenId, destinoId, cantidad } = analizado.data;
  const [rastreo] = await tx
    .select({ rastreo: categoria.rastreo })
    .from(producto)
    .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
    .where(eq(producto.id, productoId));
  if (rastreo === undefined) {
    return fallo("no_encontrado");
  }
  if (rastreo.rastreo === "por_cantidad") {
    const movido = await trasladarPorCantidad(tx, { productoId, origenId, destinoId, cantidad: cantidadPositiva(cantidad), usuarioId: aprobadorId });
    return movido.ok ? { ok: true, resultado: { trasladadas: cantidad } } : fallo(movido.motivo);
  }
  const disponibles = await tx
    .select({ id: unidad.id })
    .from(unidad)
    .where(and(eq(unidad.productoId, productoId), eq(unidad.sucursalId, origenId), eq(unidad.estado, "disponible")))
    .orderBy(asc(unidad.creadoEn), asc(unidad.id))
    .limit(cantidad)
    .for("update");
  if (disponibles.length < cantidad) {
    return fallo("sin_stock");
  }
  for (const { id } of disponibles) {
    const movido = await trasladarUnidad(tx, id, destinoId, aprobadorId);
    if (!movido.ok) {
      return fallo(movido.motivo);
    }
  }
  return { ok: true, resultado: { trasladadas: cantidad } };
}

async function cancelarPedido(tx: Transaccion, datos: unknown, aprobadorId: string): Promise<ResultadoDeEjecucion> {
  const analizado = esquemaCancelarPedido.safeParse(datos);
  if (!analizado.success) {
    return fallo("datos_invalidos");
  }
  const cambio = await cambiarEstadoDePedido(tx, {
    id: analizado.data.pedidoId,
    a: estadoDePedidoCancelado,
    usuarioId: aprobadorId,
    soloDesde: "cualquiera",
    motivo: analizado.data.motivo ?? "Cancelado por propuesta del agente",
  });
  return cambio.ok ? { ok: true, resultado: { pedidoId: analizado.data.pedidoId } } : fallo(cambio.motivo);
}

async function reasignarEntrega(tx: Transaccion, datos: unknown, aprobadorId: string): Promise<ResultadoDeEjecucion> {
  const analizado = esquemaReasignarEntrega.safeParse(datos);
  if (!analizado.success) {
    return fallo("datos_invalidos");
  }
  const [repartidor] = await tx
    .select({ id: usuario.id })
    .from(usuario)
    .where(and(eq(usuario.id, analizado.data.repartidorId), eq(usuario.rol, "repartidor"), eq(usuario.activo, true)));
  if (repartidor === undefined) {
    return fallo("repartidor_no_valido");
  }
  const [actual] = await tx.select({ estado: entrega.estado }).from(entrega).where(eq(entrega.id, analizado.data.entregaId)).for("update");
  if (actual === undefined) {
    return fallo("no_encontrado");
  }
  if (!["pendiente", "asignada", "fallida"].includes(actual.estado)) {
    return fallo("transicion_no_permitida");
  }
  await guardarDatosDeEntrega(tx, analizado.data.entregaId, { repartidorId: repartidor.id });
  if (actual.estado !== "asignada") {
    const cambio = await cambiarEstadoDeEntrega(tx, { id: analizado.data.entregaId, a: "asignada", usuarioId: aprobadorId });
    if (!cambio.ok) {
      return fallo(cambio.motivo);
    }
  }
  return { ok: true, resultado: { entregaId: analizado.data.entregaId, repartidorId: repartidor.id } };
}

/** Agente · Ejecutar una propuesta aprobada desde sus datos guardados, nunca desde texto del modelo */
export async function ejecutarPropuesta(
  tx: Transaccion,
  propuesta: { readonly id: string; readonly tipo: string; readonly datos: unknown },
  aprobadorId: string,
  ahora: Date,
): Promise<ResultadoDeEjecucion> {
  switch (propuesta.tipo) {
    case "compra":
      return compra(tx, propuesta.id, propuesta.datos, aprobadorId, ahora);
    case "traslado":
      return traslado(tx, propuesta.datos, aprobadorId);
    case "cancelar_pedido":
      return cancelarPedido(tx, propuesta.datos, aprobadorId);
    case "reasignar_entrega":
      return reasignarEntrega(tx, propuesta.datos, aprobadorId);
    case "aviso":
      return { ok: true, resultado: { enterado: true } };
    default:
      return fallo("tipo_desconocido");
  }
}
