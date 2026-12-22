import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio, corridaAgente } from "@/datos/esquema";
import { crearClienteFalso } from "@/servidor/agente/modelo/falso";
import type { ClienteDeModelo, RespuestaDelModelo } from "@/servidor/agente/modelo/interfaz";
import type { SesionUsuario } from "@/servidor/auth";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const estado = vi.hoisted(() => ({ sesion: null as SesionUsuario | null, cliente: null as ClienteDeModelo | null }));
const precio = { entrada: 1, entradaEnCache: 0.1, salida: 5 };

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(estado.sesion) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));
vi.mock("@/servidor/agente/modelo/openai", () => ({ crearClienteSegunEntorno: () => estado.cliente }));

const { preguntarAlAgente, revisarAhora, listarPropuestas } = await import("@/servidor/acciones/agente");
const { reiniciarLimites, topesDeFrecuenciaDelAgente } = await import("@/servidor/limites");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
const uso = { entrada: 100, entradaEnCache: 0, escrituraEnCache: 0, salida: 20 };

function texto(contenido: string): RespuestaDelModelo {
  return { texto: contenido, llamadas: [], uso, cortada: false };
}

async function guardarComercio(conModelo: boolean) {
  await db.delete(comercio);
  const agente = conModelo ? { modelo: "modelo-de-prueba", precios: { "modelo-de-prueba": precio } } : {};
  const configuracion = { ...configuracionTiendaCelulares, agente };
  await db.insert(comercio).values({ nombre: configuracion.nombre, moneda: configuracion.moneda, localidad: configuracion.localidad, zonaHoraria: configuracion.zonaHoraria, configuracion });
}

beforeEach(async () => {
  reiniciarLimites();
  await limpiarBase(db);
  e = await crearEscenario(db);
  await guardarComercio(true);
  estado.sesion = { id: e.usuarioId, nombre: "P", rol: "dueno", sucursalesIds: [] };
  estado.cliente = null;
});
afterAll(async () => {
  await conexion.end();
});

describe("límite de frecuencia del chat y de la revisión manual", () => {
  it("después de las preguntas permitidas el chat rechaza sin llamar al modelo", async () => {
    const cliente = crearClienteFalso(Array.from({ length: topesDeFrecuenciaDelAgente.preguntas }, () => texto("Ok.")));
    estado.cliente = cliente;
    for (let i = 0; i < topesDeFrecuenciaDelAgente.preguntas; i += 1) {
      expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: true, datos: { texto: "Ok." } });
    }
    expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: false, error: "rechazado", detalle: "demasiadas_solicitudes" });
    expect(cliente.peticiones).toHaveLength(topesDeFrecuenciaDelAgente.preguntas);
  });

  it("después de las revisiones permitidas revisar ahora rechaza sin abrir corrida", async () => {
    for (let i = 0; i < topesDeFrecuenciaDelAgente.revisiones; i += 1) {
      expect((await revisarAhora({})).ok).toBe(true);
    }
    const antes = await db.select().from(corridaAgente);
    expect(await revisarAhora({})).toEqual({ ok: false, error: "rechazado", detalle: "demasiadas_solicitudes" });
    expect(await db.select().from(corridaAgente)).toHaveLength(antes.length);
  });

  it("una pregunta mal formada no gasta del límite", async () => {
    estado.cliente = crearClienteFalso([texto("Ok.")]);
    for (let i = 0; i < topesDeFrecuenciaDelAgente.preguntas + 2; i += 1) {
      expect(await preguntarAlAgente({ pregunta: "", historial: [] })).toMatchObject({ error: "entrada_invalida" });
    }
    expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: true, datos: { texto: "Ok." } });
  });
});

describe("dos revisiones manuales a la vez", () => {
  it("solo una corre y la otra dice que hay una en curso", async () => {
    const resultados = await Promise.all([revisarAhora({}), revisarAhora({})]);
    const correctas = resultados.filter((resultado) => resultado.ok);
    const ocupadas = resultados.filter((resultado) => !resultado.ok);
    expect(correctas).toHaveLength(1);
    expect(ocupadas).toEqual([{ ok: false, error: "rechazado", detalle: "revision_en_curso" }]);
    expect(await db.select().from(corridaAgente)).toHaveLength(1);
  });
});

describe("la pantalla sabe si el asistente está conectado", () => {
  it("con cliente y modelo está conectado", async () => {
    estado.cliente = crearClienteFalso([]);
    const resultado = await listarPropuestas({});
    expect(resultado).toMatchObject({ ok: true, datos: { asistenteConectado: true } });
  });

  it("sin clave o sin modelo no está conectado", async () => {
    estado.cliente = null;
    expect(await listarPropuestas({})).toMatchObject({ ok: true, datos: { asistenteConectado: false } });
    estado.cliente = crearClienteFalso([]);
    await guardarComercio(false);
    expect(await listarPropuestas({})).toMatchObject({ ok: true, datos: { asistenteConectado: false } });
  });
});
