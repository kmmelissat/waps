import "server-only";
import { z } from "zod";
import type { ConfiguracionDelAgente } from "@/config/agente";
import type { Entorno } from "@/config/entorno";
import type { ClienteDeModelo, MensajeAlModelo, PeticionAlModelo, RespuestaDelModelo } from "./interfaz";

const direccion = "https://api.openai.com/v1/responses";
const esperaMaximaEnMilisegundos = 60_000;

const tokens = z.number().int().nonnegative();

const esquemaDeElemento = z.looseObject({
  type: z.string(),
  content: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })).nullish(),
  call_id: z.string().optional(),
  name: z.string().optional(),
  arguments: z.string().optional(),
});

const esquemaDeRespuesta = z.object({
  status: z.string(),
  output: z.array(esquemaDeElemento),
  usage: z.object({
    input_tokens: tokens,
    input_tokens_details: z.object({ cached_tokens: tokens.default(0), cache_write_tokens: tokens.default(0) }).nullish(),
    output_tokens: tokens,
  }),
});

const esquemaDeLlamada = z.object({ call_id: z.string(), name: z.string(), arguments: z.string() });

type Enviar = (url: string, opciones: RequestInit) => Promise<Response>;

function elementosDe(mensaje: MensajeAlModelo): readonly unknown[] {
  if (mensaje.rol === "herramienta") {
    return [{ type: "function_call_output", call_id: mensaje.llamadaId, output: mensaje.contenido }];
  }
  if (mensaje.rol !== "modelo") {
    return [{ role: mensaje.rol === "sistema" ? "system" : "user", content: mensaje.contenido }];
  }
  if (mensaje.continuacion !== undefined) {
    return mensaje.continuacion;
  }
  return [
    ...(mensaje.contenido === null ? [] : [{ role: "assistant", content: mensaje.contenido }]),
    ...mensaje.llamadas.map((llamada) => ({ type: "function_call", call_id: llamada.id, name: llamada.nombre, arguments: llamada.argumentos })),
  ];
}

function cuerpoDe(modelo: string, peticion: PeticionAlModelo) {
  return {
    model: modelo,
    store: false,
    max_output_tokens: peticion.maximoDeTokensDeSalida,
    input: peticion.mensajes.flatMap(elementosDe),
    ...(peticion.herramientas.length === 0
      ? {}
      : {
          tools: peticion.herramientas.map((herramienta) => ({
            type: "function",
            name: herramienta.nombre,
            description: herramienta.descripcion,
            parameters: herramienta.parametros,
            strict: false,
          })),
        }),
  };
}

function leerRespuesta(cuerpo: unknown): RespuestaDelModelo {
  const { status, output, usage } = esquemaDeRespuesta.parse(cuerpo);
  const textos = output
    .filter((elemento) => elemento.type === "message")
    .flatMap((elemento) => elemento.content ?? [])
    .filter((parte) => parte.type === "output_text")
    .map((parte) => parte.text ?? "");
  return {
    texto: textos.length === 0 ? null : textos.join(""),
    llamadas: output
      .filter((elemento) => elemento.type === "function_call")
      .map((elemento) => {
        const llamada = esquemaDeLlamada.parse(elemento);
        return { id: llamada.call_id, nombre: llamada.name, argumentos: llamada.arguments };
      }),
    uso: {
      entrada: usage.input_tokens,
      entradaEnCache: usage.input_tokens_details?.cached_tokens ?? 0,
      escrituraEnCache: usage.input_tokens_details?.cache_write_tokens ?? 0,
      salida: usage.output_tokens,
    },
    cortada: status !== "completed",
    continuacion: output,
  };
}

/** Agente · Cliente de modelo que llama a OpenAI sin SDK */
export function crearClienteDeOpenAI({
  clave,
  modelo,
  enviar = fetch,
}: {
  readonly clave: string;
  readonly modelo: string;
  readonly enviar?: Enviar;
}): ClienteDeModelo {
  return {
    responder: async (peticion) => {
      const respuesta = await enviar(direccion, {
        method: "POST",
        headers: { authorization: `Bearer ${clave}`, "content-type": "application/json" },
        body: JSON.stringify(cuerpoDe(modelo, peticion)),
        signal: AbortSignal.any([AbortSignal.timeout(esperaMaximaEnMilisegundos), ...(peticion.senal === undefined ? [] : [peticion.senal])]),
      });
      if (!respuesta.ok) {
        throw new Error(`OpenAI respondió ${respuesta.status}`);
      }
      return leerRespuesta(await respuesta.json());
    },
  };
}

/** Agente · Cliente según la clave del servidor y el modelo configurado; sin ambos no hay IA */
export function crearClienteSegunEntorno(entorno: Entorno, agente: Pick<ConfiguracionDelAgente, "modelo">): ClienteDeModelo | null {
  const clave = entorno.OPENAI_API_KEY;
  if (clave === undefined || clave === "" || agente.modelo === undefined) {
    return null;
  }
  return crearClienteDeOpenAI({ clave, modelo: agente.modelo });
}
