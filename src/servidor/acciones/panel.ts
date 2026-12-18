"use server";
import { z } from "zod";
import { etiquetasDeEstadoDePedido, estadoDePedidoSinPagar } from "@/config/estados";
import { ajustesDelPanelDelComercio, horasParaPagarDelComercio } from "@/datos/comercio";
import { consultarExistencias } from "@/datos/inventario/consultas";
import { listarPedidos } from "@/datos/pedidos/consultas";
import { ventasPagadas } from "@/datos/pedidos/ventas";
import { listarSucursales } from "@/datos/sucursales";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { variablesDeMarca } from "@/dominio/marca";
import { agruparExistencias, antiguedad, plazoRestante, resumirExistencias } from "@/dominio/panel";
import { diasDeHistorialDeVentas, resumirVentas } from "@/dominio/ventas";
import { definirAccion, definirAccionPublica } from "../definir-accion";

const milisegundosPorDia = 86_400_000;

function etiquetaDelDia(dia: string): string {
  const nombre = new Intl.DateTimeFormat("es-SV", { weekday: "short", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));
  return nombre.replace(".", "").replace(/^./, (letra) => letra.toUpperCase());
}

function dolaresEnteros(montoEnCentavos: number): string {
  return `$${Math.round(montoEnCentavos / 100).toLocaleString("en-US")}`;
}

function porcentaje(valor: number, maximo: number): number {
  return maximo <= 0 ? 0 : Math.round((valor / maximo) * 100);
}

/** Marca · Leer el nombre, el logo y los colores del comercio */
export const marcaDelComercio = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const { marca } = await ajustesDelPanelDelComercio(db);
    return { ok: true, datos: { ...marca, variables: variablesDeMarca(marca) } };
  },
});

/** Resumen · Ver las cifras del día de mis sucursales */
export const resumenDelPanel = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const ahora = new Date();
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const ajustes = await ajustesDelPanelDelComercio(db);
    const horasParaPagar = await horasParaPagarDelComercio(db);
    const [pedidos, existencias, sucursales, ventas] = await Promise.all([
      listarPedidos(db, { alcance, ahora }),
      consultarExistencias(db, alcance, ahora),
      listarSucursales(db, alcance),
      ventasPagadas(db, { alcance, desde: new Date(ahora.getTime() - diasDeHistorialDeVentas * milisegundosPorDia), hasta: new Date(ahora.getTime() + milisegundosPorDia) }),
    ]);
    const resumenDeVentas = resumirVentas(ventas, ahora, ajustes.zonaHoraria);
    const mayorDelDia = Math.max(...resumenDeVentas.porDia.map((dia) => dia.total));
    const productos = agruparExistencias(existencias);
    const resumen = resumirExistencias(productos, ajustes.umbralPorAgotarse);
    const mayorPorSucursal = Math.max(0, ...Object.values(resumen.unidadesPorSucursal));
    const anterior = resumenDeVentas.mesAnteriorMismosDias;
    return {
      ok: true,
      datos: {
        ventas: {
          mes: dolaresEnteros(resumenDeVentas.mes),
          variacion: anterior === null ? null : Math.round(((resumenDeVentas.mes - anterior) / anterior) * 100),
          semana: formatearUsd(centavos(resumenDeVentas.porDia.reduce((suma, dia) => suma + dia.total, 0))),
          dias: resumenDeVentas.porDia.map((dia, indice) => ({
            dia: dia.dia,
            etiqueta: etiquetaDelDia(dia.dia),
            total: formatearUsd(centavos(dia.total)),
            corto: dolaresEnteros(dia.total),
            altura: Math.max(4, porcentaje(dia.total, mayorDelDia)),
            esHoy: indice === resumenDeVentas.porDia.length - 1,
          })),
        },
        pedidosPorPagar: pedidos.filter((pedido) => pedido.estado === estadoDePedidoSinPagar).length,
        unidades: resumen.unidades,
        reservadas: resumen.reservadas,
        porAgotarse: resumen.porAgotarse,
        agotados: resumen.agotados,
        umbral: ajustes.umbralPorAgotarse,
        recientes: pedidos.slice(0, 5).map((pedido) => ({
          codigo: pedido.codigo,
          cliente: pedido.clienteNombre,
          sucursal: pedido.sucursal,
          total: formatearUsd(pedido.total),
          estado: pedido.estado,
          etiqueta: etiquetasDeEstadoDePedido[pedido.estado] ?? pedido.estado,
          detalle: pedido.estado === estadoDePedidoSinPagar ? plazoRestante(pedido.creadoEn, ahora, horasParaPagar) : antiguedad(pedido.creadoEn, ahora),
        })),
        porReponer: resumen.porReponer.map((producto) => ({
          nombre: producto.nombre,
          sku: producto.sku,
          disponible: producto.disponible,
          nivel: porcentaje(producto.disponible, ajustes.umbralPorAgotarse),
        })),
        porSucursal: sucursales.map((sucursal) => ({
          id: sucursal.id,
          nombre: sucursal.nombre,
          unidades: resumen.unidadesPorSucursal[sucursal.id] ?? 0,
          nivel: porcentaje(resumen.unidadesPorSucursal[sucursal.id] ?? 0, mayorPorSucursal),
        })),
      },
    };
  },
});

/** Inventario · Ver una fila por producto con lo disponible en cada una de mis sucursales */
export const inventarioPorProducto = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const [existencias, sucursales] = await Promise.all([consultarExistencias(db, alcance, new Date()), listarSucursales(db, alcance)]);
    const ajustes = await ajustesDelPanelDelComercio(db);
    return {
      ok: true,
      datos: {
        umbral: ajustes.umbralPorAgotarse,
        sucursales: sucursales.map((sucursal) => ({ id: sucursal.id, nombre: sucursal.nombre, corto: sucursal.codigo.slice(0, 3).toUpperCase() })),
        productos: agruparExistencias(existencias),
      },
    };
  },
});
