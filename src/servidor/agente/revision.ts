import { z } from "zod";
import type { ConfiguracionDelAgente } from "@/config/agente";
import { obtenerActorAgente } from "@/datos/agente/actor";
import { cerrarCorrida, gastoDeApiEntre, iniciarCorrida } from "@/datos/agente/corridas";
import { aNuevaPropuesta, guardarPropuestas, vencerPropuestas } from "@/datos/agente/propuestas";
import type { Ejecutor } from "@/datos/cliente";
import { detectarPropuestas, type EntradaDelAgente } from "@/dominio/agente/detectores";
import { explicarPropuesta } from "@/dominio/agente/explicacion";
import type { Propuesta } from "@/dominio/agente/propuestas";
import { crearExclusion } from "./exclusion";
import { costoEnMicrodolares, costoMaximoEnMicrodolares, microdolaresACentavos, saldoEnMicrodolares } from "./modelo/gasto";
import type { ClienteDeModelo, PeticionAlModelo, UsoDeTokens } from "./modelo/interfaz";
import { crearPresupuestoEnMemoria } from "./modelo/presupuesto";

const microdolaresPorCentavo = 10_000;
const milisegundosPorHora = 3_600_000;
const horasDeVigenciaDeUnaPropuesta = 72;
const largoMaximoDeExplicacion = 400;
const instrucciones =
  "Eres el asistente de un comercio. Recibes una lista JSON de propuestas con su explicación base. Reescribe cada explicación en español claro y breve, para el dueño. No cambies ni inventes cifras, nombres ni cantidades. Responde solo un arreglo JSON de textos, uno por propuesta y en el mismo orden.";

export interface OpcionesDeRevision {
  readonly agente: ConfiguracionDelAgente;
  readonly cliente: ClienteDeModelo | null;
  readonly ahora: () => Date;
  readonly zonaHoraria: string;
  readonly leer: (ejecutor: Ejecutor, ahora: Date) => Promise<EntradaDelAgente>;
}

export type ResultadoDeRevision =
  | {
      readonly estado: "ok";
      readonly corridaId: string;
      readonly detectadas: number;
      readonly guardadas: number;
      readonly repetidas: number;
      readonly vencidas: number;
      readonly usoIa: boolean;
      readonly costoCentavos: number;
    }
  | { readonly estado: "error"; readonly corridaId: string };

interface Explicaciones {
  readonly textos: readonly string[];
  readonly usoIa: boolean;
  readonly motivoSinIa: string | null;
  readonly uso: UsoDeTokens | null;
  readonly costoEnMicrodolares: number;
}

const esquemaDeTextos = z.array(z.string().trim().min(1).max(largoMaximoDeExplicacion));

function inicioDelDiaLocal(ahora: Date, zonaHoraria: string): Date {
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: zonaHoraria, hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(ahora);
  const valor = (tipo: string): number => Number(partes.find((parte) => parte.type === tipo)?.value ?? 0);
  const transcurrido = ((valor("hour") * 60 + valor("minute")) * 60 + valor("second")) * 1000 + ahora.getUTCMilliseconds();
  return new Date(ahora.getTime() - transcurrido);
}

function numerosDe(texto: string): Set<string> {
  return new Set(texto.match(/\d+/g) ?? []);
}

function conservaLasCifras(base: string, nuevo: string): boolean {
  const permitidos = numerosDe(base);
  return [...numerosDe(nuevo)].every((numero) => permitidos.has(numero));
}

function leerTextos(texto: string | null, base: readonly string[]): string[] | null {
  if (texto === null) {
    return null;
  }
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return null;
  }
  const leido = esquemaDeTextos.safeParse(crudo);
  if (!leido.success || leido.data.length !== base.length) {
    return null;
  }
  return leido.data.map((nuevo, i) => {
    const original = base[i] ?? "";
    return conservaLasCifras(original, nuevo) ? nuevo : original;
  });
}

async function explicar(
  ejecutor: Ejecutor,
  opciones: OpcionesDeRevision,
  ahora: Date,
  propuestas: readonly Propuesta[],
): Promise<Explicaciones> {
  const base = propuestas.map(explicarPropuesta);
  const sinIa = (motivo: string): Explicaciones => ({ textos: base, usoIa: false, motivoSinIa: motivo, uso: null, costoEnMicrodolares: 0 });
  const { agente, cliente } = opciones;
  if (cliente === null || agente.modelo === undefined) {
    return sinIa("sin_modelo");
  }
  const precio = agente.precios[agente.modelo];
  if (precio === undefined) {
    return sinIa("sin_precio");
  }
  if (propuestas.length === 0) {
    return sinIa("sin_propuestas");
  }
  const inicio = inicioDelDiaLocal(ahora, opciones.zonaHoraria);
  const gastadoHoy = (await gastoDeApiEntre(ejecutor, inicio, new Date(inicio.getTime() + 24 * milisegundosPorHora))) * microdolaresPorCentavo;
  const presupuesto = crearPresupuestoEnMemoria(saldoEnMicrodolares(agente, { gastadoHoy }));
  const peticion: PeticionAlModelo = {
    mensajes: [
      { rol: "sistema", contenido: instrucciones },
      { rol: "usuario", contenido: JSON.stringify(base.map((explicacion, indice) => ({ indice, tipo: propuestas[indice]?.tipo, explicacion }))) },
    ],
    herramientas: [],
    maximoDeTokensDeSalida: agente.maximoDeTokensDeSalida,
  };
  const reserva = await presupuesto.reservar(costoMaximoEnMicrodolares(peticion, precio));
  if (reserva === null) {
    return sinIa("sin_presupuesto");
  }
  try {
    const respuesta = await cliente.responder(peticion);
    const costo = costoEnMicrodolares(respuesta.uso, precio);
    await reserva.liquidar(costo);
    const textos = respuesta.cortada ? null : leerTextos(respuesta.texto, base);
    return { textos: textos ?? base, usoIa: true, motivoSinIa: null, uso: respuesta.uso, costoEnMicrodolares: costo };
  } catch {
    await reserva.liquidar(0);
    return sinIa("fallo_del_modelo");
  }
}

const vigenciaDeUnaRevisionMs = 5 * 60_000;
const turnoDeRevision = crearExclusion({ vigenciaMs: vigenciaDeUnaRevisionMs });

/** Agente · Correr la revisión diaria solo si no hay otra en curso, sea manual o programada */
export async function ejecutarRevisionExclusiva(ejecutor: Ejecutor, opciones: OpcionesDeRevision): Promise<ResultadoDeRevision | { readonly estado: "ocupada" }> {
  const turno = await turnoDeRevision.intentar(() => ejecutarRevisionDiaria(ejecutor, opciones));
  return turno.ocupada ? { estado: "ocupada" } : turno.resultado;
}

/** Agente · Revisión diaria: detectar, explicar con el tope de gasto, guardar propuestas y cerrar la corrida */
export async function ejecutarRevisionDiaria(ejecutor: Ejecutor, opciones: OpcionesDeRevision): Promise<ResultadoDeRevision> {
  const ahora = opciones.ahora();
  const corridaId = await iniciarCorrida(ejecutor);
  const cierreSinIa = { llamadasAHerramientas: 0, tokensDeEntrada: 0, tokensDeSalida: 0, costoCentavos: 0, llamadasAlModelo: 0 };
  try {
    const vencidas = await vencerPropuestas(ejecutor, ahora);
    const agenteId = await obtenerActorAgente(ejecutor);
    const propuestas = detectarPropuestas(await opciones.leer(ejecutor, ahora));
    const explicaciones = await explicar(ejecutor, opciones, ahora, propuestas);
    const guardado = await guardarPropuestas(ejecutor, {
      corridaId,
      agenteId,
      venceEn: new Date(ahora.getTime() + horasDeVigenciaDeUnaPropuesta * milisegundosPorHora),
      propuestas: propuestas.map((propuesta, i) => aNuevaPropuesta(propuesta, explicaciones.textos[i] ?? explicarPropuesta(propuesta))),
    });
    const costoCentavos = microdolaresACentavos(explicaciones.costoEnMicrodolares);
    await cerrarCorrida(ejecutor, corridaId, {
      ...cierreSinIa,
      completa: true,
      llamadasAlModelo: explicaciones.usoIa ? 1 : 0,
      tokensDeEntrada: explicaciones.uso?.entrada ?? 0,
      tokensDeSalida: explicaciones.uso?.salida ?? 0,
      costoCentavos,
      usoIa: explicaciones.usoIa,
      motivoSinIa: explicaciones.motivoSinIa,
    });
    return { estado: "ok", corridaId, detectadas: propuestas.length, ...guardado, vencidas, usoIa: explicaciones.usoIa, costoCentavos };
  } catch {
    await cerrarCorrida(ejecutor, corridaId, { ...cierreSinIa, completa: false, usoIa: false, motivoSinIa: "error" });
    return { estado: "error", corridaId };
  }
}
