import { describe, expect, it } from "vitest";
import { esquemaAgente } from "@/config/agente";
import { conversar, type HerramientaDelModelo } from "@/servidor/agente/modelo/conversar";
import { crearClienteFalso } from "@/servidor/agente/modelo/falso";
import { costoEnMicrodolares, microdolaresACentavos, saldoEnMicrodolares } from "@/servidor/agente/modelo/gasto";
import type { MensajeAlModelo, RespuestaDelModelo } from "@/servidor/agente/modelo/interfaz";

const precio = { entrada: 1, entradaEnCache: 0.1, salida: 5 };
const agente = esquemaAgente.parse({ modelo: "modelo-de-prueba", precios: { "modelo-de-prueba": precio } });
const uso = { entrada: 100, entradaEnCache: 0, escrituraEnCache: 0, salida: 20 };
const mensajes: readonly MensajeAlModelo[] = [{ rol: "usuario", contenido: "Ordena las propuestas" }];
const saldo = 1_000_000;

function texto(contenido: string): RespuestaDelModelo {
  return { texto: contenido, llamadas: [], uso, cortada: false };
}

function pide(...nombres: string[]): RespuestaDelModelo {
  return { texto: null, llamadas: nombres.map((nombre, i) => ({ id: `llamada_${i}`, nombre, argumentos: "{}" })), uso, cortada: false };
}

function herramienta(salida: unknown = { ok: true }): HerramientaDelModelo & { veces: number } {
  const creada = {
    nombre: "ver_existencias",
    descripcion: "Existencias por sucursal",
    parametros: { type: "object", properties: {} },
    veces: 0,
    ejecutar: () => {
      creada.veces += 1;
      return Promise.resolve(salida);
    },
  };
  return creada;
}

describe("costo y saldo", () => {
  it("cobra cada tipo de token a su precio y redondea hacia arriba", () => {
    expect(costoEnMicrodolares({ entrada: 1000, entradaEnCache: 400, escrituraEnCache: 0, salida: 10 }, precio)).toBe(690);
    expect(costoEnMicrodolares({ entrada: 1, entradaEnCache: 1, escrituraEnCache: 0, salida: 0 }, precio)).toBe(1);
  });

  it("cobra la escritura en caché a su precio, o al de entrada si no lo hay", () => {
    const usoConEscritura = { entrada: 100, entradaEnCache: 0, escrituraEnCache: 100, salida: 0 };
    expect(costoEnMicrodolares(usoConEscritura, precio)).toBe(100);
    expect(costoEnMicrodolares(usoConEscritura, { ...precio, escrituraEnCache: 1.25 })).toBe(125);
  });

  it("pasa a centavos hacia arriba", () => {
    expect(microdolaresACentavos(0)).toBe(0);
    expect(microdolaresACentavos(1)).toBe(1);
    expect(microdolaresACentavos(20_001)).toBe(3);
  });

  it("el saldo nunca es negativo y el chat tiene además su tope por usuario", () => {
    expect(saldoEnMicrodolares(agente, { gastadoHoy: 0 })).toBe(1_000_000);
    expect(saldoEnMicrodolares(agente, { gastadoHoy: 2_000_000 })).toBe(0);
    expect(saldoEnMicrodolares(agente, { gastadoHoy: 0, gastadoHoyEnChatPorElUsuario: 50_000 })).toBe(200_000);
    expect(saldoEnMicrodolares(agente, { gastadoHoy: 990_000, gastadoHoyEnChatPorElUsuario: 0 })).toBe(10_000);
  });
});

describe("conversación con topes", () => {
  it("devuelve el texto, los tokens y el costo calculado por el código", async () => {
    const cliente = crearClienteFalso([texto("listo")]);
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [] });
    expect(resultado).toMatchObject({ completa: true, texto: "listo", pasos: 1, llamadasAHerramientas: 0, costoEnMicrodolares: 200, uso });
    expect(cliente.peticiones[0]?.maximoDeTokensDeSalida).toBe(agente.maximoDeTokensDeSalida);
  });

  it("con saldo en cero no llama", async () => {
    const cliente = crearClienteFalso([texto("no")]);
    const resultado = await conversar({ cliente, agente, saldo: 0, mensajes, herramientas: [] });
    expect(resultado).toMatchObject({ completa: false, motivo: "sin_presupuesto", texto: null, pasos: 0, costoEnMicrodolares: 0 });
    expect(cliente.peticiones).toHaveLength(0);
  });

  it("si el costo máximo estimado no cabe en el saldo, la siguiente llamada ni se intenta", async () => {
    const cliente = crearClienteFalso([
      { ...pide("ver_existencias"), uso: { entrada: 900_000, entradaEnCache: 0, escrituraEnCache: 0, salida: 0 } },
      texto("no"),
    ]);
    const resultado = await conversar({ cliente, agente, saldo: 910_000, mensajes, herramientas: [herramienta()] });
    expect(resultado).toMatchObject({ completa: false, motivo: "sin_presupuesto", pasos: 1, costoEnMicrodolares: 900_000 });
    expect(cliente.peticiones).toHaveLength(1);
  });

  it.each([
    ["sin cliente", null, agente, "sin_cliente"],
    ["sin modelo", crearClienteFalso([]), esquemaAgente.parse({}), "sin_modelo"],
    ["sin precio del modelo", crearClienteFalso([]), esquemaAgente.parse({ modelo: "otro" }), "sin_precio"],
    ["con un modelo que se llama como una propiedad heredada", crearClienteFalso([]), esquemaAgente.parse({ modelo: "constructor" }), "sin_precio"],
  ])("%s no llama", async (_caso, cliente, configuracion, motivo) => {
    const resultado = await conversar({ cliente, agente: configuracion, saldo, mensajes, herramientas: [] });
    expect(resultado).toMatchObject({ completa: false, motivo, pasos: 0, costoEnMicrodolares: 0 });
    expect(cliente?.peticiones ?? []).toHaveLength(0);
  });

  it("ejecuta la herramienta pedida y le devuelve el resultado al modelo", async () => {
    const cliente = crearClienteFalso([{ ...pide("ver_existencias"), continuacion: [{ type: "reasoning" }] }, texto("listo")]);
    const ver = herramienta({ disponibles: 3 });
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [ver] });
    expect(resultado).toMatchObject({ completa: true, texto: "listo", pasos: 2, llamadasAHerramientas: 1, costoEnMicrodolares: 400 });
    expect(ver.veces).toBe(1);
    expect(cliente.peticiones[1]?.mensajes.slice(1)).toMatchObject([
      { rol: "modelo", continuacion: [{ type: "reasoning" }] },
      { rol: "herramienta", llamadaId: "llamada_0", contenido: '{"disponibles":3}' },
    ]);
  });

  it("un guion que nunca termina llega al tope de llamadas al modelo", async () => {
    const cliente = crearClienteFalso(() => pide("ver_existencias"));
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [herramienta()] });
    expect(resultado).toMatchObject({ completa: false, motivo: "tope_de_pasos", pasos: 8 });
    expect(cliente.peticiones).toHaveLength(8);
  });

  it("no pasa del tope de llamadas a herramientas", async () => {
    const cliente = crearClienteFalso(() => pide("ver_existencias", "ver_existencias", "ver_existencias"));
    const ver = herramienta();
    const resultado = await conversar({ cliente, agente: { ...agente, maximoDeLlamadasAHerramientas: 4 }, saldo, mensajes, herramientas: [ver] });
    expect(resultado).toMatchObject({ completa: false, motivo: "tope_de_herramientas", llamadasAHerramientas: 4 });
    expect(ver.veces).toBe(4);
  });

  it("corta el texto de cada herramienta al largo máximo", async () => {
    const cliente = crearClienteFalso([pide("ver_existencias"), texto("listo")]);
    await conversar({ cliente, agente: { ...agente, maximoDeCaracteresPorHerramienta: 10 }, saldo, mensajes, herramientas: [herramienta("x".repeat(500))] });
    expect(cliente.peticiones[1]?.mensajes.at(-1)).toMatchObject({ contenido: '"xxxxxxxxx' });
  });

  it("una herramienta inexistente o con argumentos rotos no se ejecuta y el modelo recibe el error", async () => {
    const ver = herramienta();
    const cliente = crearClienteFalso([
      { texto: null, llamadas: [{ id: "a", nombre: "trasladar_todo", argumentos: "{}" }, { id: "b", nombre: "ver_existencias", argumentos: "{roto" }], uso, cortada: false },
      texto("listo"),
    ]);
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [ver] });
    expect(resultado).toMatchObject({ completa: true, llamadasAHerramientas: 2 });
    expect(ver.veces).toBe(0);
    expect(cliente.peticiones[1]?.mensajes.slice(-2)).toMatchObject([
      { llamadaId: "a", contenido: '{"error":"herramienta_desconocida"}' },
      { llamadaId: "b", contenido: '{"error":"argumentos_invalidos"}' },
    ]);
  });

  it("si una herramienta falla, termina incompleta y conserva el costo", async () => {
    const cliente = crearClienteFalso([pide("ver_existencias"), texto("no")]);
    const rota = { ...herramienta(), ejecutar: () => Promise.reject(new Error("base caída")) };
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [rota] });
    expect(resultado).toMatchObject({ completa: false, motivo: "fallo_de_herramienta", costoEnMicrodolares: 200 });
    expect(cliente.peticiones).toHaveLength(1);
  });

  it("si el modelo falla, cobra el máximo estimado porque no se sabe cuánto costó", async () => {
    const cliente = crearClienteFalso(() => {
      throw new Error("tiempo agotado");
    });
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [] });
    expect(resultado).toMatchObject({ completa: false, motivo: "fallo_del_modelo", texto: null, pasos: 1 });
    expect(resultado.costoEnMicrodolares).toBeGreaterThanOrEqual(agente.maximoDeTokensDeSalida * precio.salida);
  });

  it("una respuesta cortada no se usa ni ejecuta herramientas", async () => {
    const ver = herramienta();
    const cliente = crearClienteFalso([{ ...pide("ver_existencias"), texto: "a medias", cortada: true }]);
    const resultado = await conversar({ cliente, agente, saldo, mensajes, herramientas: [ver] });
    expect(resultado).toMatchObject({ completa: false, motivo: "respuesta_cortada", texto: null, costoEnMicrodolares: 200 });
    expect(ver.veces).toBe(0);
  });
});
