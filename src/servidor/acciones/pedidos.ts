"use server";
import { z } from "zod";
import { crearPedido } from "@/datos/pedidos/crear";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { listarPedidos, obtenerPedido, pedidoEstaEnElAlcance } from "@/datos/pedidos/consultas";
import { vencerPedidosSegunPlazoDelComercio } from "@/datos/pedidos/vencer-sin-pagar";
import type { Rechazo } from "@/datos/inventario/resultado";
import { estadosDePedido, estadosQueExigenMotivoAlCancelar, reglasDeCambioDePedido } from "@/config/estados";
import { cantidadPositiva } from "@/dominio/dinero";
import { accionesOfrecidas, estadosDeOrigenPermitidos } from "@/dominio/permisos";
import { definirAccion, type ResultadoDeAccion } from "../definir-accion";

type FalloDeAccion = Extract<ResultadoDeAccion<never>, { readonly ok: false }>;

function rechazado(motivo: Rechazo["motivo"]): FalloDeAccion {
  return { ok: false, error: "rechazado", detalle: motivo };
}

const lineaPorCantidad = z.object({
  tipo: z.literal("cantidad"),
  productoId: z.uuid(),
  cantidad: z.number().int().positive().transform(cantidadPositiva),
});

const lineaPorUnidad = z.object({ tipo: z.literal("unidad"), unidadId: z.uuid() });

/** Pedidos · Crear un pedido de una sucursal y reservar lo que pide */
export const crearPedidoDeSucursal = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: (entrada) => [entrada.sucursalId],
  entrada: z.object({
    sucursalId: z.uuid(),
    clienteNombre: z.string().trim().min(1),
    clienteTelefono: z.string().trim().min(1).optional(),
    lineas: z.array(z.discriminatedUnion("tipo", [lineaPorCantidad, lineaPorUnidad])).min(1),
  }),
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await crearPedido(db, {
      sucursalId: entrada.sucursalId,
      clienteNombre: entrada.clienteNombre,
      ...(entrada.clienteTelefono === undefined ? {} : { clienteTelefono: entrada.clienteTelefono }),
      creadoPorId: usuario.id,
      lineas: entrada.lineas,
      ahora: new Date(),
    });
    return resultado.ok ? { ok: true, datos: { pedidoId: resultado.pedidoId, codigo: resultado.codigo } } : rechazado(resultado.motivo);
  },
});

/** Pedidos · Ver los pedidos de las sucursales a las que tengo acceso */
export const listarPedidosPermitidos = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({ estado: z.string().min(1).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const pedidos = await listarPedidos(db, {
      alcance,
      ...(entrada.estado === undefined ? {} : { estado: entrada.estado }),
      ahora: new Date(),
    });
    return {
      ok: true,
      datos: pedidos.map((fila) => ({ ...fila, acciones: accionesOfrecidas(usuario.rol, fila.estado, estadosDePedido, reglasDeCambioDePedido) })),
    };
  },
});

/** Pedidos · Ver el detalle de un pedido de mis sucursales */
export const verPedido = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({ pedidoId: z.uuid() }),
  async ejecutar({ usuario, entrada, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const detalle = await obtenerPedido(db, { pedidoId: entrada.pedidoId, alcance, ahora: new Date() });
    return detalle === null
      ? rechazado("no_encontrado")
      : { ok: true, datos: { ...detalle, acciones: accionesOfrecidas(usuario.rol, detalle.estado, estadosDePedido, reglasDeCambioDePedido) } };
  },
});

/** Pedidos · Pasar un pedido de mis sucursales a otro estado permitido */
export const cambiarEstadoDelPedido = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({ pedidoId: z.uuid(), a: z.string().min(1), motivo: z.string().max(300).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    if (!(await pedidoEstaEnElAlcance(db, entrada.pedidoId, alcance))) {
      return rechazado("no_encontrado");
    }
    await vencerPedidosSegunPlazoDelComercio(db, new Date());
    const origenes = estadosDeOrigenPermitidos(usuario.rol, entrada.a, reglasDeCambioDePedido);
    const resultado = await cambiarEstadoDePedido(db, {
      id: entrada.pedidoId,
      a: entrada.a,
      usuarioId: usuario.id,
      soloDesde: origenes,
      ...(entrada.motivo === undefined ? {} : { motivo: entrada.motivo }),
      ...(entrada.a === reglasDeCambioDePedido.cancelado ? { exigeMotivoDesde: estadosQueExigenMotivoAlCancelar } : {}),
    });
    return resultado.ok ? { ok: true, datos: { estado: entrada.a } } : rechazado(resultado.motivo);
  },
});
