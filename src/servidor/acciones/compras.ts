"use server";
import { z } from "zod";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { cancelarOrdenDeCompra, listarOrdenesDeCompra, recibirOrdenDeCompra, type FilaDeOrdenDeCompra } from "@/datos/agente/ordenes";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { textosDeLaPantallaDeCompras as textos } from "@/config/textos-de-compras";
import { estadoDeOrdenPedida } from "@/config/estados";
import { definirAccion } from "../definir-accion";

const limiteDeCerradas = 20;

function visible(fila: FilaDeOrdenDeCompra, formato: Intl.DateTimeFormat) {
  return {
    id: fila.id,
    estado: fila.estado,
    estadoTexto: textos.etiquetasDeEstado[fila.estado] ?? fila.estado,
    producto: fila.producto,
    sku: fila.sku,
    porUnidad: fila.porUnidad,
    etiquetaIdentificador: fila.etiquetaIdentificador,
    proveedor: fila.proveedor,
    sucursal: fila.sucursal,
    cantidad: fila.cantidad,
    costoEstimado: formatearUsd(centavos(fila.costoEstimadoCentavos)),
    fecha: formato.format(fila.recibidaEn ?? fila.fechaEsperada),
  };
}

/** Compras · Ver las órdenes de compra en camino y las cerradas, solo el dueño */
export const listarOrdenes = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const [lectura, ajustes] = await Promise.all([listarOrdenesDeCompra(db, { persona: { rol: usuario.rol }, limiteDeCerradas }), ajustesDelPanelDelComercio(db)]);
    if (!lectura.ok) {
      return { ok: false, error: "no_autorizado" };
    }
    const formato = new Intl.DateTimeFormat("es-SV", { dateStyle: "medium", timeZone: ajustes.zonaHoraria });
    const filas = lectura.ordenes.map((fila) => visible(fila, formato));
    return {
      ok: true,
      datos: {
        abiertas: filas.filter((fila) => fila.estado === estadoDeOrdenPedida),
        cerradas: filas.filter((fila) => fila.estado !== estadoDeOrdenPedida),
      },
    };
  },
});

/** Compras · Recibir una orden de compra y sumar el inventario, solo el dueño */
export const recibirOrden = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ ordenId: z.uuid(), identificadores: z.array(z.string().trim().min(1).max(64)).max(500).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await recibirOrdenDeCompra(db, {
      ordenId: entrada.ordenId,
      persona: { id: usuario.id, rol: usuario.rol },
      ...(entrada.identificadores === undefined ? {} : { identificadores: entrada.identificadores }),
    });
    return resultado.ok ? { ok: true, datos: { ordenId: entrada.ordenId } } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Compras · Cancelar una orden de compra que todavía no llegó, solo el dueño */
export const cancelarOrden = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ ordenId: z.uuid() }),
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await cancelarOrdenDeCompra(db, { ordenId: entrada.ordenId, persona: { id: usuario.id, rol: usuario.rol } });
    return resultado.ok ? { ok: true, datos: { ordenId: entrada.ordenId } } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});
