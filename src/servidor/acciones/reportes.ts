"use server";
import { z } from "zod";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { lineasVendidas } from "@/datos/pedidos/lineas-vendidas";
import { listarSucursales } from "@/datos/sucursales";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { armarReporte, atajosDeReporte, resolverRangoDeReporte, sumarDias, type FilaDeReporte, type Reporte } from "@/dominio/reportes";
import { diaLocal } from "@/dominio/zona-horaria";
import { libroDeReporte } from "../reportes/escribir-reporte";
import { definirAccion } from "../definir-accion";
import type { BaseDeDatos } from "@/datos/cliente";

const filtros = z.object({
  desde: z.string().max(10).optional(),
  hasta: z.string().max(10).optional(),
  sucursalId: z.string().max(40).optional(),
});

const productosEnPantalla = 15;

function dinero(monto: number): string {
  return formatearUsd(centavos(monto));
}

function textoDeMargen(margen: number | null): string {
  return margen === null ? "—" : `${margen} %`;
}

function etiquetaDelDia(dia: string, opciones: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("es-SV", { ...opciones, timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`)).replace(".", "");
}

function fila(origen: FilaDeReporte, mayor: number) {
  return {
    clave: origen.clave,
    nombre: origen.nombre,
    sku: origen.sku,
    ventas: dinero(origen.ventas),
    costo: dinero(origen.costo),
    ganancia: dinero(origen.ganancia),
    margen: textoDeMargen(origen.margen),
    unidades: origen.unidades,
    parte: mayor <= 0 ? 0 : Math.max(0, Math.round((origen.ventas / mayor) * 100)),
    enPerdida: origen.ganancia < 0,
  };
}

function filas(origen: readonly FilaDeReporte[]) {
  const mayor = origen.reduce((m, f) => Math.max(m, f.ventas), 0);
  return origen.map((f) => fila(f, mayor));
}

async function cargarReporte(db: BaseDeDatos, entrada: z.infer<typeof filtros>) {
  const ahora = new Date();
  const ajustes = await ajustesDelPanelDelComercio(db);
  const hoy = diaLocal(ahora, ajustes.zonaHoraria);
  const { rango, aviso } = resolverRangoDeReporte({ desde: entrada.desde, hasta: entrada.hasta }, hoy);
  const sucursales = await listarSucursales(db, "todas");
  const elegida = sucursales.find((s) => s.id === entrada.sucursalId);
  const lineas = await lineasVendidas(db, {
    alcance: elegida === undefined ? "todas" : [elegida.id],
    desde: new Date(`${sumarDias(rango.desde, -1)}T00:00:00Z`),
    hasta: new Date(`${sumarDias(rango.hasta, 2)}T00:00:00Z`),
  });
  const reporte: Reporte = armarReporte(lineas, rango, ajustes.zonaHoraria);
  return { reporte, aviso, hoy, sucursales: sucursales.map((s) => ({ id: s.id, nombre: s.nombre })), elegida: elegida === undefined ? null : { id: elegida.id, nombre: elegida.nombre } };
}

/** Reportes · Ver las ventas, la ganancia y el margen por día, sucursal, categoría y producto en un rango de fechas */
export const reporteDeVentas = definirAccion({
  roles: ["dueno"],
  sucursales: (entrada) => (entrada.sucursalId === undefined ? [] : [entrada.sucursalId]),
  entrada: filtros,
  async ejecutar({ entrada, db }) {
    const { reporte, aviso, hoy, sucursales, elegida } = await cargarReporte(db, entrada);
    const mejorDia = reporte.porDia.reduce((m, dia) => Math.max(m, dia.ventas), 0);
    const { total } = reporte;
    return {
      ok: true,
      datos: {
        rango: reporte.rango,
        hoy,
        aviso,
        atajos: atajosDeReporte(hoy),
        sucursales,
        sucursalElegida: elegida?.id ?? "",
        cifras: { ventas: dinero(total.ventas), costo: dinero(total.costo), ganancia: dinero(total.ganancia), margen: textoDeMargen(total.margen), pedidos: total.pedidos, unidades: total.unidades },
        enPerdida: total.ganancia < 0,
        porDia: reporte.porDia.map((dia) => ({
          dia: dia.dia,
          corto: etiquetaDelDia(dia.dia, { day: "numeric" }),
          largo: etiquetaDelDia(dia.dia, { weekday: "short", day: "numeric", month: "short" }),
          ventas: dinero(dia.ventas),
          ganancia: dinero(dia.ganancia),
          altura: mejorDia <= 0 ? 0 : Math.round((Math.max(0, dia.ventas) / mejorDia) * 100),
        })),
        porSucursal: filas(reporte.porSucursal),
        porCategoria: filas(reporte.porCategoria),
        porProducto: filas(reporte.porProducto.slice(0, productosEnPantalla)),
        totalDeProductos: reporte.porProducto.length,
        masVendidos: filas(reporte.masVendidos),
        menosVendidos: filas(reporte.menosVendidos),
      },
    };
  },
});

function enBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

/** Reportes · Descargar el reporte de ventas en Excel con los mismos filtros de la pantalla */
export const descargarReporteDeVentas = definirAccion({
  roles: ["dueno"],
  sucursales: (entrada) => (entrada.sucursalId === undefined ? [] : [entrada.sucursalId]),
  entrada: filtros,
  async ejecutar({ entrada, db }) {
    const { reporte, elegida } = await cargarReporte(db, entrada);
    const bytes = await libroDeReporte(reporte, elegida?.nombre ?? "Todas");
    return { ok: true, datos: { nombreDeArchivo: `reporte-de-ventas_${reporte.rango.desde}_${reporte.rango.hasta}.xlsx`, contenidoBase64: enBase64(bytes) } };
  },
});
