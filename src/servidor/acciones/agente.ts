"use server";
import { z } from "zod";
import { estadoDePropuestaAbierta } from "@/config/estados";
import { consecuenciaDeAprobar, etiquetasDeEstadoDePropuesta, etiquetasDeTipoDePropuesta, textosDeRechazoDePropuesta } from "@/config/textos-del-agente";
import { leerEntorno } from "@/config/entorno";
import { ajustesDelPanelDelComercio, configuracionDelAgenteDelComercio, configuracionDelComercio } from "@/datos/comercio";
import { largoMaximoDePregunta, responderAlDueno, turnosMaximosDeHistorial } from "../agente/chat";
import { leerEntradaDelAgente } from "../agente/lectura";
import { crearClienteSegunEntorno } from "../agente/modelo/openai";
import { ejecutarRevisionExclusiva } from "../agente/revision";
import { dentroDelLimite } from "../limites";
import { decidirPropuesta } from "@/datos/agente/decidir";
import { listarPropuestas as leerPropuestas, vencerPropuestas, type FilaDePropuesta } from "@/datos/agente/propuestas";
import { esquemaPropuesta } from "@/dominio/agente/propuestas";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { definirAccion } from "../definir-accion";

interface Detalle {
  readonly etiqueta: string;
  readonly valor: string;
}

function resumenDe(fila: FilaDePropuesta): { readonly titulo: string; readonly detalles: Detalle[] } {
  const analizada = esquemaPropuesta.safeParse(fila.datos);
  const etiqueta = etiquetasDeTipoDePropuesta[fila.tipo] ?? fila.tipo;
  if (!analizada.success) {
    return { titulo: etiqueta, detalles: [] };
  }
  const propuesta = analizada.data;
  if (propuesta.tipo === "compra") {
    return {
      titulo: `Comprar ${propuesta.cantidad} de ${propuesta.producto}`,
      detalles: [
        { etiqueta: "Sucursal", valor: propuesta.sucursal },
        { etiqueta: "Proveedor", valor: propuesta.proveedor },
        { etiqueta: "Costo total", valor: formatearUsd(centavos(propuesta.costoTotal)) },
        { etiqueta: "Disponible", valor: String(propuesta.disponible) },
      ],
    };
  }
  if (propuesta.tipo === "traslado") {
    return {
      titulo: `Trasladar ${propuesta.cantidad} de ${propuesta.producto}`,
      detalles: [
        { etiqueta: "Origen", valor: propuesta.origen },
        { etiqueta: "Destino", valor: propuesta.destino },
        { etiqueta: "Disponible en origen", valor: String(propuesta.disponibleOrigen) },
        { etiqueta: "Disponible en destino", valor: String(propuesta.disponibleDestino) },
      ],
    };
  }
  if (propuesta.motivo === "pedido_atrasado") {
    return { titulo: `Pedido ${propuesta.codigo}`, detalles: [{ etiqueta: "Sucursal", valor: propuesta.sucursal }, { etiqueta: "Horas", valor: String(propuesta.horas) }] };
  }
  if (propuesta.motivo === "inventario_no_cuadra") {
    return { titulo: propuesta.producto, detalles: [] };
  }
  if (propuesta.motivo === "faltan_datos") {
    return { titulo: `Faltan datos en ${propuesta.items.length} ${propuesta.items.length === 1 ? "producto" : "productos"}`, detalles: propuesta.items.slice(0, 8).map((item) => ({ etiqueta: item.producto, valor: item.sucursal })) };
  }
  return { titulo: propuesta.producto, detalles: [{ etiqueta: "Sucursal", valor: propuesta.sucursal }] };
}

function resultadoDe(fila: FilaDePropuesta): string | null {
  if (fila.estado === "fallida") {
    return fila.motivoDeFallo === null ? null : `No se pudo hacer: ${textosDeRechazoDePropuesta[fila.motivoDeFallo] ?? fila.motivoDeFallo}`;
  }
  if (fila.estado === "ejecutada") {
    return fila.tipo === "compra" ? "Se registró la orden de compra." : fila.tipo === "traslado" ? "El traslado se hizo." : null;
  }
  return null;
}

/** Agente · Ver las propuestas por decidir y las últimas decididas, solo para el dueño */
export const listarPropuestas = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const ahora = new Date();
    await vencerPropuestas(db, ahora);
    const [abiertas, todas, ajustes, agente] = await Promise.all([
      leerPropuestas(db, { persona: { rol: usuario.rol }, estados: [estadoDePropuestaAbierta] }),
      leerPropuestas(db, { persona: { rol: usuario.rol }, limite: 40 }),
      ajustesDelPanelDelComercio(db),
      configuracionDelAgenteDelComercio(db),
    ]);
    if (!abiertas.ok || !todas.ok) {
      return { ok: false, error: "no_autorizado" };
    }
    const formato = new Intl.DateTimeFormat("es-SV", { dateStyle: "medium", timeStyle: "short", timeZone: ajustes.zonaHoraria });
    const visible = (fila: FilaDePropuesta, abierta: boolean) => ({
      id: fila.id,
      tipo: fila.tipo,
      tipoTexto: etiquetasDeTipoDePropuesta[fila.tipo] ?? fila.tipo,
      estadoTexto: etiquetasDeEstadoDePropuesta[fila.estado] ?? fila.estado,
      explicacion: fila.explicacion,
      fecha: formato.format(abierta ? fila.venceEn : (fila.decididaEn ?? fila.venceEn)),
      resultado: resultadoDe(fila),
      consecuencia: consecuenciaDeAprobar[fila.tipo] ?? null,
      ...resumenDe(fila),
    });
    return {
      ok: true,
      datos: {
        asistenteConectado: agente.modelo !== undefined && crearClienteSegunEntorno(leerEntorno(), agente) !== null,
        abiertas: abiertas.propuestas.map((fila) => visible(fila, true)),
        recientes: todas.propuestas.filter((fila) => fila.estado !== estadoDePropuestaAbierta).slice(0, 10).map((fila) => visible(fila, false)),
      },
    };
  },
});

/** Agente · Saber si el asistente puede responder preguntas, solo para el dueño */
export const estadoDelAsistente = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ db }) {
    const agente = await configuracionDelAgenteDelComercio(db);
    return { ok: true, datos: { conectado: agente.modelo !== undefined && crearClienteSegunEntorno(leerEntorno(), agente) !== null } };
  },
});

/** Agente · Aprobar una propuesta y ejecutarla en la misma transacción, solo el dueño */
export const aprobarPropuesta = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ propuestaId: z.uuid() }),
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await decidirPropuesta(db, { propuestaId: entrada.propuestaId, persona: { id: usuario.id, rol: usuario.rol }, decision: "aprobar", ahora: new Date() });
    if (!resultado.ok) {
      return { ok: false, error: "rechazado", detalle: resultado.motivo };
    }
    return { ok: true, datos: { estado: resultado.estado } };
  },
});

const microdolaresPorCentavo = 10_000;

/** Agente · Preguntarle al agente con herramientas de solo lectura, solo el dueño */
export const preguntarAlAgente = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({
    pregunta: z.string().trim().min(1).max(largoMaximoDePregunta),
    historial: z.array(z.object({ rol: z.enum(["usuario", "agente"]), texto: z.string().max(largoMaximoDePregunta * 4) })).max(turnosMaximosDeHistorial * 2),
  }),
  async ejecutar({ usuario, entrada, db }) {
    if (!(await dentroDelLimite("preguntarAlAgente"))) {
      return { ok: false, error: "rechazado", detalle: "demasiadas_solicitudes" };
    }
    const ahora = new Date();
    const { agente } = await configuracionDelComercio(db);
    const respuesta = await responderAlDueno({
      agente,
      cliente: crearClienteSegunEntorno(leerEntorno(), agente),
      pregunta: entrada.pregunta,
      historial: entrada.historial,
      saldoEnMicrodolares: agente.gastoDiarioDeChatPorUsuarioEnCentavos * microdolaresPorCentavo,
      fuentes: {
        leerEntrada: () => leerEntradaDelAgente(db, ahora),
        leerPropuestas: async () => {
          const abiertas = await leerPropuestas(db, { persona: { rol: usuario.rol }, estados: [estadoDePropuestaAbierta] });
          return abiertas.ok ? abiertas.propuestas.map((fila) => ({ tipo: fila.tipo, explicacion: fila.explicacion, venceEn: fila.venceEn.toISOString() })) : [];
        },
      },
    });
    return respuesta.ok ? { ok: true, datos: { texto: respuesta.texto } } : { ok: false, error: "rechazado", detalle: respuesta.motivo };
  },
});

/** Agente · Correr la revisión diaria ahora mismo, solo el dueño */
export const revisarAhora = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ db }) {
    if (!(await dentroDelLimite("revisarAhora"))) {
      return { ok: false, error: "rechazado", detalle: "demasiadas_solicitudes" };
    }
    const { agente } = await configuracionDelComercio(db);
    const { zonaHoraria } = await ajustesDelPanelDelComercio(db);
    const resultado = await ejecutarRevisionExclusiva(db, {
      agente,
      cliente: crearClienteSegunEntorno(leerEntorno(), agente),
      ahora: () => new Date(),
      zonaHoraria,
      leer: leerEntradaDelAgente,
    });
    if (resultado.estado === "ocupada") {
      return { ok: false, error: "rechazado", detalle: "revision_en_curso" };
    }
    if (resultado.estado === "error") {
      return { ok: false, error: "rechazado", detalle: "revision_fallida" };
    }
    const { guardadas, repetidas, vencidas, usoIa } = resultado;
    return { ok: true, datos: { guardadas, repetidas, vencidas, usoIa } };
  },
});

/** Agente · Rechazar una propuesta sin ejecutar nada, solo el dueño */
export const rechazarPropuesta = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ propuestaId: z.uuid(), motivo: z.string().trim().max(300).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await decidirPropuesta(db, {
      propuestaId: entrada.propuestaId,
      persona: { id: usuario.id, rol: usuario.rol },
      decision: "rechazar",
      ...(entrada.motivo === undefined || entrada.motivo === "" ? {} : { motivo: entrada.motivo }),
      ahora: new Date(),
    });
    if (!resultado.ok) {
      return { ok: false, error: "rechazado", detalle: resultado.motivo };
    }
    return { ok: true, datos: { estado: resultado.estado } };
  },
});
