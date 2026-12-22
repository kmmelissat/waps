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

export interface HerramientaDelModelo extends DefinicionDeHerramienta {
  readonly ejecutar: (argumentos: unknown) => Promise<unknown>;
}

export type MotivoSinRespuesta =
  | "sin_cliente"
  | "sin_modelo"
  | "sin_precio"
  | "sin_presupuesto"
  | "tope_de_pasos"
  | "tope_de_herramientas"
  | "respuesta_cortada"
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

export interface Conversacion {
  readonly cliente: ClienteDeModelo | null;
  readonly agente: ConfiguracionDelAgente;
  readonly saldo: number;
  readonly mensajes: readonly MensajeAlModelo[];
  readonly herramientas: readonly HerramientaDelModelo[];
}

function sumarUso(a: UsoDeTokens, b: UsoDeTokens): UsoDeTokens {
  return {
    entrada: a.entrada + b.entrada,
    entradaEnCache: a.entradaEnCache + b.entradaEnCache,
    escrituraEnCache: a.escrituraEnCache + b.escrituraEnCache,
    salida: a.salida + b.salida,
  };
}

async function responderA(llamada: LlamadaAHerramienta, herramientas: readonly HerramientaDelModelo[]): Promise<unknown> {
  const herramienta = herramientas.find((candidata) => candidata.nombre === llamada.nombre);
  if (herramienta === undefined) {
    return { error: "herramienta_desconocida" };
  }
  let argumentos: unknown;
  try {
    argumentos = JSON.parse(llamada.argumentos);
  } catch {
    return { error: "argumentos_invalidos" };
  }
  return herramienta.ejecutar(argumentos);
}

/** Agente · Conversa con el modelo sin pasar los topes de pasos, herramientas y gasto */
export async function conversar({ cliente, agente, saldo, mensajes, herramientas }: Conversacion): Promise<ResultadoDeConversacion> {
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
    const peticion: PeticionAlModelo = {
      mensajes: historial,
      herramientas: definiciones,
      maximoDeTokensDeSalida: agente.maximoDeTokensDeSalida,
    };
    const costoMaximo = costoMaximoEnMicrodolares(peticion, precio);
    if (consumo.costoEnMicrodolares + costoMaximo > saldo) {
      return incompleta("sin_presupuesto");
    }

    let respuesta: RespuestaDelModelo;
    try {
      respuesta = await cliente.responder(peticion);
    } catch {
      consumo = { ...consumo, pasos: consumo.pasos + 1, costoEnMicrodolares: consumo.costoEnMicrodolares + costoMaximo };
      return incompleta("fallo_del_modelo");
    }
    consumo = {
      ...consumo,
      pasos: consumo.pasos + 1,
      uso: sumarUso(consumo.uso, respuesta.uso),
      costoEnMicrodolares: consumo.costoEnMicrodolares + costoEnMicrodolares(respuesta.uso, precio),
    };

    if (respuesta.cortada) {
      return incompleta("respuesta_cortada");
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
        salida = await responderA(llamada, herramientas);
      } catch {
        return incompleta("fallo_de_herramienta");
      }
      const contenido = JSON.stringify(salida ?? null).slice(0, agente.maximoDeCaracteresPorHerramienta);
      historial.push({ rol: "herramienta", llamadaId: llamada.id, contenido });
    }
  }
  return incompleta("tope_de_pasos");
}
