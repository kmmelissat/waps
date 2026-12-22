import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { leerEntorno } from "@/config/entorno";
import type { PeticionAlModelo } from "@/servidor/agente/modelo/interfaz";
import { crearClienteDeOpenAI, crearClienteSegunEntorno } from "@/servidor/agente/modelo/openai";

const peticion: PeticionAlModelo = {
  mensajes: [
    { rol: "sistema", contenido: "Eres el agente" },
    { rol: "usuario", contenido: "Revisa" },
    { rol: "modelo", contenido: "Voy a mirar", llamadas: [{ id: "call_1", nombre: "ver_existencias", argumentos: "{}" }] },
    { rol: "herramienta", llamadaId: "call_1", contenido: '{"disponibles":3}' },
  ],
  herramientas: [{ nombre: "ver_existencias", descripcion: "Existencias", parametros: { type: "object", properties: {} } }],
  maximoDeTokensDeSalida: 500,
};

const respuestaDeLaApi = {
  status: "completed",
  output: [
    { type: "reasoning", id: "rs_1", encrypted_content: "cifrado", summary: [] },
    { type: "message", role: "assistant", content: [{ type: "output_text", text: "Dos " }, { type: "output_text", text: "propuestas" }] },
    { type: "function_call", id: "fc_1", call_id: "call_2", name: "ver_existencias", arguments: "{}" },
  ],
  usage: { input_tokens: 120, input_tokens_details: { cached_tokens: 20, cache_write_tokens: 5 }, output_tokens: 40 },
};

function simular(cuerpo: unknown, estado = 200) {
  const enviados: { url: string; opciones: RequestInit }[] = [];
  const enviar = (url: string, opciones: RequestInit) => {
    enviados.push({ url, opciones });
    return Promise.resolve(new Response(JSON.stringify(cuerpo), { status: estado }));
  };
  return { enviar, enviados };
}

function cuerpoEnviado(opciones: RequestInit | undefined): unknown {
  return JSON.parse(opciones?.body as string) as unknown;
}

describe("adaptador de OpenAI", () => {
  it("envía la petición a la API de respuestas sin guardar la conversación", async () => {
    const { enviar, enviados } = simular(respuestaDeLaApi);
    await crearClienteDeOpenAI({ clave: "sk-prueba", modelo: "modelo-de-prueba", enviar }).responder(peticion);
    expect(enviados[0]?.url).toBe("https://api.openai.com/v1/responses");
    expect(enviados[0]?.opciones.method).toBe("POST");
    expect(new Headers(enviados[0]?.opciones.headers).get("authorization")).toBe("Bearer sk-prueba");
    expect(enviados[0]?.opciones.signal).toBeInstanceOf(AbortSignal);
    expect(cuerpoEnviado(enviados[0]?.opciones)).toEqual({
      model: "modelo-de-prueba",
      store: false,
      max_output_tokens: 500,
      input: [
        { role: "system", content: "Eres el agente" },
        { role: "user", content: "Revisa" },
        { role: "assistant", content: "Voy a mirar" },
        { type: "function_call", call_id: "call_1", name: "ver_existencias", arguments: "{}" },
        { type: "function_call_output", call_id: "call_1", output: '{"disponibles":3}' },
      ],
      tools: [{ type: "function", name: "ver_existencias", description: "Existencias", parameters: { type: "object", properties: {} }, strict: false }],
    });
  });

  it("lee texto, llamadas, tokens y los elementos que hay que devolverle", async () => {
    const { enviar } = simular(respuestaDeLaApi);
    const respuesta = await crearClienteDeOpenAI({ clave: "sk-prueba", modelo: "m", enviar }).responder(peticion);
    expect(respuesta).toEqual({
      texto: "Dos propuestas",
      llamadas: [{ id: "call_2", nombre: "ver_existencias", argumentos: "{}" }],
      uso: { entrada: 120, entradaEnCache: 20, escrituraEnCache: 5, salida: 40 },
      cortada: false,
      continuacion: respuestaDeLaApi.output,
    });
  });

  it("devuelve la continuación tal como vino en la siguiente petición", async () => {
    const { enviar, enviados } = simular(respuestaDeLaApi);
    await crearClienteDeOpenAI({ clave: "sk-prueba", modelo: "m", enviar }).responder({
      ...peticion,
      herramientas: [],
      mensajes: [{ rol: "modelo", contenido: "x", llamadas: [], continuacion: respuestaDeLaApi.output }],
    });
    expect(cuerpoEnviado(enviados[0]?.opciones)).toMatchObject({ input: respuestaDeLaApi.output });
    expect(cuerpoEnviado(enviados[0]?.opciones)).not.toHaveProperty("tools");
  });

  it("marca como cortada una respuesta incompleta", async () => {
    const { enviar } = simular({ status: "incomplete", output: [], usage: { input_tokens: 10, output_tokens: 500 } });
    const respuesta = await crearClienteDeOpenAI({ clave: "sk-prueba", modelo: "m", enviar }).responder(peticion);
    expect(respuesta).toMatchObject({ cortada: true, texto: null, uso: { entradaEnCache: 0, escrituraEnCache: 0 } });
  });

  it("un error de la API no revela la clave ni el cuerpo", async () => {
    const { enviar } = simular({ error: { message: "clave sk-secreta mala" } }, 401);
    const llamada = crearClienteDeOpenAI({ clave: "sk-secreta", modelo: "m", enviar }).responder(peticion);
    await expect(llamada).rejects.toThrow("OpenAI respondió 401");
    await expect(llamada).rejects.not.toThrow(/sk-secreta/);
  });

  it("rechaza una respuesta que no trae el uso de tokens", async () => {
    const { enviar } = simular({ status: "completed", output: [] });
    await expect(crearClienteDeOpenAI({ clave: "sk-prueba", modelo: "m", enviar }).responder(peticion)).rejects.toThrow();
  });

  it("sin clave o sin modelo no hay cliente", () => {
    expect(crearClienteSegunEntorno(leerEntorno({}), { modelo: "m" })).toBeNull();
    expect(crearClienteSegunEntorno(leerEntorno({ OPENAI_API_KEY: "" }), { modelo: "m" })).toBeNull();
    expect(crearClienteSegunEntorno(leerEntorno({ OPENAI_API_KEY: "sk-prueba" }), { modelo: undefined })).toBeNull();
    expect(crearClienteSegunEntorno(leerEntorno({ OPENAI_API_KEY: "sk-prueba" }), { modelo: "m" })).not.toBeNull();
  });

  it("solo el adaptador conoce la API de OpenAI y nadie importa su SDK", () => {
    const archivos = readdirSync("src", { recursive: true, encoding: "utf8" })
      .filter((archivo) => /\.tsx?$/.test(archivo))
      .map((archivo) => path.posix.join("src", archivo.split(path.sep).join("/")));
    expect(archivos.filter((archivo) => readFileSync(archivo, "utf8").includes("api.openai.com"))).toEqual(["src/servidor/agente/modelo/openai.ts"]);
    expect(archivos.filter((archivo) => /from "openai(\/[^"]*)?"/.test(readFileSync(archivo, "utf8")))).toEqual([]);
  });
});
