import type { z } from "zod";
import type { ConfiguracionDelAgente } from "@/config/agente";
import { costoEnMicrodolares, costoMaximoEnMicrodolares } from "./gasto";
import type {
  ClienteDeModelo,
  DefinicionDeHerramienta,
  LlamadaAHerramienta,
  MensajeAlModelo,
  PeticionAlModelo,
  RespuestaDelModelo,
  UsoDeTokens,
} from "./interfaz";
import type { PresupuestoDeGasto, ReservaDeGasto } from "./presupuesto";

export interface HerramientaDelModelo<Esquema extends z.ZodType = z.ZodType> extends DefinicionDeHerramienta {
  readonly esquema: Esquema;
  ejecutar(argumentos: z.output<Esquema>): Promise<unknown>;
}

export type MotivoSinRespuesta =
  | "sin_cliente"
  | "sin_modelo"
  | "sin_precio"
  | "sin_presupuesto"
  | "fallo_del_presupuesto"
  | "plazo_agotado"
  | "tope_de_pasos"
  | "tope_de_herramientas"
  | "respuesta_cortada"
  | "respuesta_demasiado_larga"
  | "fallo_del_modelo"
  | "fallo_de_herramienta";

interface Consumo {
  readonly pasos: number;
  readonly llamadasAHerramientas: number;
  readonly uso: UsoDeTokens;
  readonly costoEnMicrodolares: number;
}

export type ResultadoDeConversacion = Consumo &
  (
    | { readonly completa: true; readonly texto: string | null }
    | { readonly completa: false; readonly texto: null; readonly motivo: MotivoSinRespuesta }
  );

export interface LimitesDeConversacion {
  readonly plazoTotalEnMilisegundos?: number;
  readonly maximoDeCaracteresDeRespuesta?: number;
}

export const limitesPorDefecto = {
  plazoTotalEnMilisegundos: 120_000,
  maximoDeCaracteresDeRespuesta: 16_000,
};

export interface Conversacion {
  readonly cliente: ClienteDeModelo | null;
  readonly agente: ConfiguracionDelAgente;
  readonly presupuesto: PresupuestoDeGasto;
  readonly mensajes: readonly MensajeAlModelo[];
  readonly herramientas: readonly HerramientaDelModelo[];
  readonly limites?: LimitesDeConversacion;
}

const plazoVencido = Symbol("plazo_vencido");

function sumarUso(a: UsoDeTokens, b: UsoDeTokens): UsoDeTokens {
  return {
    entrada: a.entrada + b.entrada,
    entradaEnCache: a.entradaEnCache + b.entradaEnCache,
    escrituraEnCache: a.escrituraEnCache + b.escrituraEnCache,
    salida: a.salida + b.salida,
  };
}

async function dentroDelPlazo<T>(iniciar: (senal: AbortSignal) => Promise<T>, milisegundos: number): Promise<T | typeof plazoVencido> {
  const control = new AbortController();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const vencido = new Promise<typeof plazoVencido>((resolver) => {
    temporizador = setTimeout(() => {
      control.abort();
      resolver(plazoVencido);
    }, milisegundos);
  });
  try {
    return await Promise.race([iniciar(control.signal), vencido]);
  } finally {
    clearTimeout(temporizador);
  }
}

async function liquidar(reserva: ReservaDeGasto, costo: number): Promise<boolean> {
  try {
    await reserva.liquidar(costo);
    return true;
  } catch {
    return false;
  }
}

function camposInvalidos(error: z.ZodError): string[] {
  const campos = error.issues.flatMap((problema) => (problema.code === "unrecognized_keys" ? problema.keys : [problema.path.join(".")]));
  return [...new Set(campos.filter((campo) => campo !== ""))];
}

async function responderA(llamada: LlamadaAHerramienta, herramientas: readonly HerramientaDelModelo[], maximoDeCaracteres: number): Promise<unknown> {
  const herramienta = herramientas.find((candidata) => candidata.nombre === llamada.nombre);
  if (herramienta === undefined) {
    return { error: "herramienta_desconocida" };
  }
  if (llamada.argumentos.length > maximoDeCaracteres) {
    return { error: "argumentos_invalidos" };
  }
  let crudos: unknown;
  try {
    crudos = JSON.parse(llamada.argumentos);
  } catch {
    return { error: "argumentos_invalidos" };
  }
  const validados = herramienta.esquema.safeParse(crudos);
  if (!validados.success) {
    return { error: "argumentos_invalidos", campos: camposInvalidos(validados.error) };
  }
  return herramienta.ejecutar(validados.data);
}

/** Agente · Conversa con el modelo sin pasar los topes de pasos, herramientas, gasto, plazo y tamaño */
export async function conversar({ cliente, agente, presupuesto, mensajes, herramientas, limites }: Conversacion): Promise<ResultadoDeConversacion> {
  const plazoTotal = limites?.plazoTotalEnMilisegundos ?? limitesPorDefecto.plazoTotalEnMilisegundos;
  const maximoDeRespuesta = limites?.maximoDeCaracteresDeRespuesta ?? limitesPorDefecto.maximoDeCaracteresDeRespuesta;
  const limiteDeTiempo = Date.now() + plazoTotal;
  let consumo: Consumo = {
    pasos: 0,
    llamadasAHerramientas: 0,
    uso: { entrada: 0, entradaEnCache: 0, escrituraEnCache: 0, salida: 0 },
    costoEnMicrodolares: 0,
  };
  const incompleta = (motivo: MotivoSinRespuesta): ResultadoDeConversacion => ({ ...consumo, completa: false, texto: null, motivo });

  if (cliente === null) {
    return incompleta("sin_cliente");
  }
  if (agente.modelo === undefined) {
    return incompleta("sin_modelo");
  }
  const precio = Object.hasOwn(agente.precios, agente.modelo) ? agente.precios[agente.modelo] : undefined;
  if (precio === undefined) {
    return incompleta("sin_precio");
  }

  const historial = [...mensajes];
  const definiciones = herramientas.map(({ nombre, descripcion, parametros }) => ({ nombre, descripcion, parametros }));

  while (consumo.pasos < agente.maximoDeLlamadasAlModelo) {
    if (limiteDeTiempo - Date.now() <= 0) {
      return incompleta("plazo_agotado");
    }
    const peticion: PeticionAlModelo = {
      mensajes: historial,
      herramientas: definiciones,
      maximoDeTokensDeSalida: agente.maximoDeTokensDeSalida,
    };
    const costoMaximo = costoMaximoEnMicrodolares(peticion, precio);
    let reserva: ReservaDeGasto | null;
    try {
      reserva = await presupuesto.reservar(costoMaximo);
    } catch {
      return incompleta("fallo_del_presupuesto");
    }
    if (reserva === null) {
      return incompleta("sin_presupuesto");
    }

    let respuesta: RespuestaDelModelo | typeof plazoVencido;
    try {
      respuesta = await dentroDelPlazo((senal) => cliente.responder({ ...peticion, senal }), limiteDeTiempo - Date.now());
    } catch {
      consumo = { ...consumo, pasos: consumo.pasos + 1, costoEnMicrodolares: consumo.costoEnMicrodolares + costoMaximo };
      await liquidar(reserva, costoMaximo);
      return incompleta("fallo_del_modelo");
    }
    if (respuesta === plazoVencido) {
      consumo = { ...consumo, pasos: consumo.pasos + 1, costoEnMicrodolares: consumo.costoEnMicrodolares + costoMaximo };
      await liquidar(reserva, costoMaximo);
      return incompleta("plazo_agotado");
    }
    const costoReal = costoEnMicrodolares(respuesta.uso, precio);
    consumo = {
      ...consumo,
      pasos: consumo.pasos + 1,
      uso: sumarUso(consumo.uso, respuesta.uso),
      costoEnMicrodolares: consumo.costoEnMicrodolares + costoReal,
    };
    if (!(await liquidar(reserva, costoReal))) {
      return incompleta("fallo_del_presupuesto");
    }

    if (respuesta.cortada) {
      return incompleta("respuesta_cortada");
    }
    if (respuesta.texto !== null && respuesta.texto.length > maximoDeRespuesta) {
      return incompleta("respuesta_demasiado_larga");
    }
    if (respuesta.llamadas.length === 0) {
      return { ...consumo, completa: true, texto: respuesta.texto };
    }

    historial.push({ rol: "modelo", contenido: respuesta.texto, llamadas: respuesta.llamadas, continuacion: respuesta.continuacion });
    for (const llamada of respuesta.llamadas) {
      if (consumo.llamadasAHerramientas >= agente.maximoDeLlamadasAHerramientas) {
        return incompleta("tope_de_herramientas");
      }
      consumo = { ...consumo, llamadasAHerramientas: consumo.llamadasAHerramientas + 1 };
      let salida: unknown;
      try {
        salida = await dentroDelPlazo(() => responderA(llamada, herramientas, agente.maximoDeCaracteresPorHerramienta), limiteDeTiempo - Date.now());
      } catch {
        return incompleta("fallo_de_herramienta");
      }
      if (salida === plazoVencido) {
        return incompleta("plazo_agotado");
      }
      const contenido = JSON.stringify(salida ?? null).slice(0, agente.maximoDeCaracteresPorHerramienta);
      historial.push({ rol: "herramienta", llamadaId: llamada.id, contenido });
    }
  }
  return incompleta("tope_de_pasos");
}
