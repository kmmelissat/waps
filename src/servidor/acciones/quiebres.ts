"use server";
import { z } from "zod";
import { diasDeSimulacionPorDefecto, diasMaximosDeSimulacion, textosDeEstadoDeQuiebre } from "@/config/quiebres";
import { ajustesDeQuiebresDelComercio } from "@/datos/comercio";
import { leerQuiebres } from "@/datos/inventario/quiebres";
import { simularConHistorial } from "@/datos/inventario/simulacion";
import { medirAcierto, type ResultadoDeSimulacion } from "@/dominio/simulacion-de-quiebres";
import { definirAccion } from "../definir-accion";

function lecturaDeSimulacion(totales: ResultadoDeSimulacion): string {
  if (totales.diasEvaluados === 0) {
    return "Todavía no hay historial suficiente para medir los avisos.";
  }
  const avisos = totales.aciertos + totales.falsasAlarmas;
  return `Avisó ${avisos} ${avisos === 1 ? "vez" : "veces"}: ${totales.aciertos} acertó y ${totales.falsasAlarmas} fue falsa alarma. Dejó pasar ${totales.noDetectados} ${totales.noDetectados === 1 ? "quiebre" : "quiebres"}.`;
}

/** Quiebres · Ver por producto y sucursal cuánto alcanza el stock y qué reponer */
export const quiebresDelPanel = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: (entrada) => (entrada.sucursalId === undefined ? [] : [entrada.sucursalId]),
  entrada: z.object({ sucursalId: z.string().min(1).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const alcance = entrada.sucursalId !== undefined ? [entrada.sucursalId] : usuario.rol === "dueno" ? ("todas" as const) : usuario.sucursalesIds;
    const ajustes = await ajustesDeQuiebresDelComercio(db);
    const filas = await leerQuiebres(db, { sucursalesIds: alcance, ahora: new Date(), ajustes });
    return {
      ok: true,
      datos: {
        diasDeVentana: ajustes.diasDeVentana,
        diasDeCobertura: ajustes.diasDeCobertura,
        filas: filas.map((fila) => ({
          productoId: fila.productoId,
          sku: fila.sku,
          producto: fila.producto,
          categoria: fila.categoria,
          sucursalId: fila.sucursalId,
          sucursal: fila.sucursal,
          disponible: fila.disponible,
          estado: fila.evaluacion.estado,
          estadoTexto: textosDeEstadoDeQuiebre[fila.evaluacion.estado],
          diasQueAlcanza: fila.evaluacion.diasQueAlcanza,
          puntoDeReorden: fila.evaluacion.puntoDeReorden,
          cantidadSugerida: fila.evaluacion.cantidadSugerida,
        })),
      },
    };
  },
});

/** Quiebres · Medir con el pasado cuánto acertaron los avisos de quiebre */
export const simulacionDeQuiebres = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ dias: z.number().int().min(1).max(diasMaximosDeSimulacion).optional() }),
  async ejecutar({ entrada, db }) {
    const ajustes = await ajustesDeQuiebresDelComercio(db);
    const dias = entrada.dias ?? diasDeSimulacionPorDefecto;
    const totales = await simularConHistorial(db, { sucursalesIds: "todas", hasta: new Date(), dias, ajustes });
    return { ok: true, datos: { dias, totales, acierto: medirAcierto(totales), lectura: lecturaDeSimulacion(totales) } };
  },
});
