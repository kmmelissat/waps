import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio, corridaAgente, propuestaAgente } from "@/datos/esquema";
import { crearClienteFalso } from "@/servidor/agente/modelo/falso";
import type { ClienteDeModelo, RespuestaDelModelo } from "@/servidor/agente/modelo/interfaz";
import type { SesionUsuario } from "@/servidor/auth";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const estado = vi.hoisted(() => ({ sesion: null as SesionUsuario | null, cliente: null as ClienteDeModelo | null }));
const precio = { entrada: 1, entradaEnCache: 0.1, salida: 5 };

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(estado.sesion) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));
vi.mock("@/servidor/agente/modelo/openai", () => ({ crearClienteSegunEntorno: () => estado.cliente }));

const { preguntarAlAgente, revisarAhora } = await import("@/servidor/acciones/agente");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
const uso = { entrada: 100, entradaEnCache: 0, escrituraEnCache: 0, salida: 20 };

function texto(contenido: string): RespuestaDelModelo {
  return { texto: contenido, llamadas: [], uso, cortada: false };
}

function como(rol: "dueno" | "sucursal" | "repartidor") {
  estado.sesion = { id: e.usuarioId, nombre: "P", rol, sucursalesIds: rol === "sucursal" ? [e.centroId] : [] };
}

async function guardarComercio(conModelo: boolean) {
  await db.delete(comercio);
  const agente = conModelo ? { modelo: "modelo-de-prueba", precios: { "modelo-de-prueba": precio } } : {};
  const configuracion = { ...configuracionTiendaCelulares, agente };
  await db.insert(comercio).values({ nombre: configuracion.nombre, moneda: configuracion.moneda, localidad: configuracion.localidad, zonaHoraria: configuracion.zonaHoraria, configuracion });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await guardarComercio(true);
  estado.sesion = null;
  estado.cliente = null;
});
afterAll(async () => {
  await conexion.end();
});

describe("chat y revisión manual del agente", () => {
  it("sin sesión o sin ser dueño no se pregunta ni se revisa", async () => {
    expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: false, error: "sin_sesion" });
    expect(await revisarAhora({})).toEqual({ ok: false, error: "sin_sesion" });
    for (const rol of ["sucursal", "repartidor"] as const) {
      como(rol);
      expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: false, error: "no_autorizado" });
      expect(await revisarAhora({})).toEqual({ ok: false, error: "no_autorizado" });
    }
    expect(await db.select().from(corridaAgente)).toHaveLength(0);
  });

  it("el dueño recibe la respuesta del modelo simulado", async () => {
    como("dueno");
    estado.cliente = crearClienteFalso([texto("Todo en orden.")]);
    expect(await preguntarAlAgente({ pregunta: "¿Cómo vamos?", historial: [] })).toEqual({ ok: true, datos: { texto: "Todo en orden." } });
  });

  it("sin modelo configurado o sin clave no hay respuesta y se explica", async () => {
    como("dueno");
    estado.cliente = null;
    expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: false, error: "rechazado", detalle: "sin_cliente" });
    estado.cliente = crearClienteFalso([texto("no debería")]);
    await guardarComercio(false);
    expect(await preguntarAlAgente({ pregunta: "hola", historial: [] })).toEqual({ ok: false, error: "rechazado", detalle: "sin_modelo" });
  });

  it("el estado del asistente refleja si hay cliente y modelo, y solo lo ve el dueño", async () => {
    const { estadoDelAsistente } = await import("@/servidor/acciones/agente");
    como("dueno");
    estado.cliente = null;
    expect(await estadoDelAsistente({})).toEqual({ ok: true, datos: { conectado: false } });
    estado.cliente = crearClienteFalso([]);
    expect(await estadoDelAsistente({})).toEqual({ ok: true, datos: { conectado: true } });
    await guardarComercio(false);
    expect(await estadoDelAsistente({})).toEqual({ ok: true, datos: { conectado: false } });
    como("sucursal");
    expect((await estadoDelAsistente({})).ok).toBe(false);
  });

  it("la configuración de la demo trae un modelo con precio para que el asistente conecte", () => {
    const { modelo, precios } = configuracionTiendaCelulares.agente;
    expect(modelo).toBeDefined();
    expect(precios[modelo ?? ""]).toBeDefined();
  });

  it("una pregunta mal formada no llega al modelo", async () => {
    como("dueno");
    const cliente = crearClienteFalso([texto("no debería")]);
    estado.cliente = cliente;
    expect(await preguntarAlAgente({ pregunta: "", historial: [] })).toMatchObject({ ok: false, error: "entrada_invalida" });
    expect(await preguntarAlAgente({ pregunta: "hola", historial: [{ rol: "otro", texto: "x" }] })).toMatchObject({ ok: false, error: "entrada_invalida" });
    expect(cliente.peticiones).toHaveLength(0);
  });

  it("revisar ahora corre la revisión diaria y deja su corrida", async () => {
    como("dueno");
    const resultado = await revisarAhora({});
    expect(resultado).toEqual({ ok: true, datos: { guardadas: 1, repetidas: 0, vencidas: 0, usoIa: false } });
    expect(await db.select().from(propuestaAgente)).toHaveLength(1);
    expect(await db.select().from(corridaAgente)).toHaveLength(1);
    expect(await revisarAhora({})).toEqual({ ok: true, datos: { guardadas: 0, repetidas: 1, vencidas: 0, usoIa: false } });
    expect(await db.select().from(propuestaAgente)).toHaveLength(1);
  });
});
