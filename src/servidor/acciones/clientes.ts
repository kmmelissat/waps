"use server";
import { z } from "zod";
import { estadosDePedido, etiquetasDeEstadoDePedido, estadoDePedidoCancelado, estadoDePedidoSinPagar } from "@/config/estados";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { pedidosParaClientes } from "@/datos/clientes/consultas";
import { agruparClientes, buscarClientes, enlaceDeWhatsappDeCliente, type EstadosParaClientes } from "@/dominio/clientes";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { fechaCorta, resumirProductos } from "@/dominio/panel";
import { definirAccion } from "../definir-accion";

const estadosCerrados = Object.entries(estadosDePedido.transiciones)
  .filter(([, destinos]) => destinos.length === 0)
  .map(([estado]) => estado);

const estadosDeClientes: EstadosParaClientes = { sinPagar: estadoDePedidoSinPagar, cancelado: estadoDePedidoCancelado, cerrados: estadosCerrados };

const claveDeClienteValida = z.string().regex(/^[tn][A-Za-z0-9_-]{1,300}$/);

/** Clientes · Ver los clientes de mis sucursales con lo comprado, la última compra y lo pendiente */
export const clientesDelPanel = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({ busqueda: z.string().trim().max(60).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const ahora = new Date();
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const [pedidos, ajustes] = await Promise.all([pedidosParaClientes(db, { alcance, ahora }), ajustesDelPanelDelComercio(db)]);
    const todos = agruparClientes(pedidos, estadosDeClientes);
    const encontrados = buscarClientes(todos, entrada.busqueda ?? "");
    return {
      ok: true,
      datos: {
        total: todos.length,
        clientes: encontrados.map((cliente) => ({
          clave: cliente.clave,
          nombre: cliente.nombre,
          telefono: cliente.telefono,
          totalComprado: formatearUsd(centavos(cliente.totalComprado)),
          compras: cliente.cantidadDeCompras,
          ultimaCompra: cliente.ultimaCompra === null ? null : fechaCorta(cliente.ultimaCompra, ajustes.zonaHoraria),
          pendientes: cliente.pendientes,
        })),
      },
    };
  },
});

/** Clientes · Ver la ficha de un cliente de mis sucursales con su historial y su WhatsApp */
export const fichaDelCliente = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({ clave: claveDeClienteValida }),
  async ejecutar({ usuario, entrada, db }) {
    const ahora = new Date();
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const [pedidos, ajustes] = await Promise.all([pedidosParaClientes(db, { alcance, ahora }), ajustesDelPanelDelComercio(db)]);
    const cliente = agruparClientes(pedidos, estadosDeClientes).find((candidato) => candidato.clave === entrada.clave);
    if (cliente === undefined) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    return {
      ok: true,
      datos: {
        clave: cliente.clave,
        nombre: cliente.nombre,
        telefono: cliente.telefono,
        whatsapp: enlaceDeWhatsappDeCliente(cliente.telefono, ajustes.tienda.whatsapp, `Hola ${cliente.nombre}`),
        totalComprado: formatearUsd(centavos(cliente.totalComprado)),
        compras: cliente.cantidadDeCompras,
        ultimaCompra: cliente.ultimaCompra === null ? null : fechaCorta(cliente.ultimaCompra, ajustes.zonaHoraria),
        pendientes: cliente.pendientes,
        pedidos: cliente.pedidos.map((pedido) => ({
          id: pedido.id,
          codigo: pedido.codigo,
          sucursal: pedido.sucursal,
          estado: pedido.estado,
          etiqueta: etiquetasDeEstadoDePedido[pedido.estado] ?? pedido.estado,
          total: formatearUsd(pedido.total),
          productos: resumirProductos(pedido.productos),
          fecha: fechaCorta(pedido.creadoEn, ajustes.zonaHoraria),
        })),
      },
    };
  },
});
