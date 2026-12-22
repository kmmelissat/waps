import { describe, expect, it, vi } from "vitest";
import { esquemaAgente } from "@/config/agente";
import { centavos } from "@/dominio/dinero";
import type { EntradaDelAgente } from "@/dominio/agente/detectores";
import { responderAlDueno, type FuentesDeLectura } from "@/servidor/agente/chat";
import { crearClienteFalso } from "@/servidor/agente/modelo/falso";
import type { RespuestaDelModelo } from "@/servidor/agente/modelo/interfaz";

const precio = { entrada: 1, entradaEnCache: 0.1, salida: 5 };
const agente = esquemaAgente.parse({ modelo: "modelo-de-prueba", precios: { "modelo-de-prueba": precio } });
const uso = { entrada: 100, entradaEnCache: 0, escrituraEnCache: 0, salida: 20 };
const saldo = 1_000_000;

const entrada: EntradaDelAgente = {
  existencias: [
    {
      productoId: "p1",
      producto: "Cargador",
      sucursalId: "s1",
      sucursal: "Sucursal Centro",
      disponible: 1,
      enCamino: 0,
      regla: { origen: "producto" },
      evaluacion: { estado: "reponer_ya", diasQueAlcanza: 2, puntoDeReorden: 6, cantidadSugerida: 10 },
    },
    {
      productoId: "p2",
      producto: "Funda",
      sucursalId: "s1",
      sucursal: "Sucursal Centro",
      disponible: 40,
      enCamino: 0,
      regla: { origen: "producto" },
      evaluacion: { estado: "bien", diasQueAlcanza: 60, puntoDeReorden: 6, cantidadSugerida: 0 },
    },
  ],
  suministros: new Map(),
  pedidosAtrasados: [{ pedidoId: "x", codigo: "PED-1", sucursalId: "s1", sucursal: "Sucursal Centro", clase: "pagado_sin_preparar", horas: 30 }],
  discrepancias: [{ productoId: "p1", producto: "Cargador" }],
  presupuestoDeCompras: centavos(100_000),
};

function fuentes(): FuentesDeLectura & { readonly leerEntrada: ReturnType<typeof vi.fn>; readonly leerPropuestas: ReturnType<typeof vi.fn> } {
  const leerEntrada = vi.fn(() => Promise.resolve(entrada));
  const leerPropuestas = vi.fn(() => Promise.resolve([{ tipo: "compra", explicacion: "Comprar 10 cargadores.", venceEn: "2026-12-24" }]));
  return { leerEntrada, leerPropuestas };
}

function texto(contenido: string): RespuestaDelModelo {
  return { texto: contenido, llamadas: [], uso, cortada: false };
}

function llamar(nombre: string, argumentos: unknown): RespuestaDelModelo {
  return { texto: null, llamadas: [{ id: "c1", nombre, argumentos: JSON.stringify(argumentos) }], uso, cortada: false };
}

function opciones(cliente: ReturnType<typeof crearClienteFalso> | null, extra: Partial<Parameters<typeof responderAlDueno>[0]> = {}) {
  return { agente, cliente, pregunta: "¿Qué debo reponer?", historial: [], fuentes: fuentes(), saldoEnMicrodolares: saldo, ...extra };
}

describe("chat del agente", () => {
  it("responde usando una herramienta de lectura y solo expone herramientas de lectura", async () => {
    const cliente = crearClienteFalso([llamar("ver_existencias", { estado: "reponer_ya" }), texto("Repón el cargador.")]);
    const resultado = await responderAlDueno(opciones(cliente));
    expect(resultado).toEqual({ ok: true, texto: "Repón el cargador." });
    expect(cliente.peticiones[0]?.herramientas.map((h) => h.nombre).sort()).toEqual([
      "ver_descuadres",
      "ver_existencias",
      "ver_pedidos_atrasados",
      "ver_propuestas_abiertas",
    ]);
    const mensajeDeHerramienta = cliente.peticiones[1]?.mensajes.find((m) => m.rol === "herramienta");
    expect(mensajeDeHerramienta?.contenido).toContain("Cargador");
    expect(mensajeDeHerramienta?.contenido).not.toContain("Funda");
  });

  it("las demás herramientas devuelven solo lo necesario", async () => {
    const cliente = crearClienteFalso([
      llamar("ver_pedidos_atrasados", {}),
      llamar("ver_descuadres", {}),
      llamar("ver_propuestas_abiertas", {}),
      texto("Listo."),
    ]);
    await responderAlDueno(opciones(cliente));
    const contenidos = cliente.peticiones[3]?.mensajes.filter((m) => m.rol === "herramienta").map((m) => m.contenido) ?? [];
    expect(contenidos).toHaveLength(3);
    expect(contenidos[0]).toContain("PED-1");
    expect(contenidos[1]).toContain("Cargador");
    expect(contenidos[2]).toContain("Comprar 10 cargadores.");
    expect(contenidos.join("")).not.toContain("pedidoId");
  });

  it("no ejecuta una herramienta con argumentos inválidos ni una desconocida", async () => {
    const lecturas = fuentes();
    const cliente = crearClienteFalso([llamar("ver_existencias", { estado: "inventado" }), llamar("borrar_todo", {}), texto("No pude.")]);
    const resultado = await responderAlDueno(opciones(cliente, { fuentes: lecturas }));
    expect(resultado).toEqual({ ok: true, texto: "No pude." });
    expect(lecturas.leerEntrada).not.toHaveBeenCalled();
  });

  it("lee la base una sola vez aunque el modelo pida varias herramientas", async () => {
    const lecturas = fuentes();
    const cliente = crearClienteFalso([llamar("ver_existencias", {}), llamar("ver_pedidos_atrasados", {}), texto("Ok.")]);
    await responderAlDueno(opciones(cliente, { fuentes: lecturas }));
    expect(lecturas.leerEntrada).toHaveBeenCalledTimes(1);
  });

  it("manda el historial reciente antes de la pregunta y recorta lo viejo", async () => {
    const historial = Array.from({ length: 30 }, (_, i) => ({ rol: i % 2 === 0 ? ("usuario" as const) : ("agente" as const), texto: `turno ${i}` }));
    const cliente = crearClienteFalso([texto("Ok.")]);
    await responderAlDueno(opciones(cliente, { historial }));
    const mensajes = cliente.peticiones[0]?.mensajes ?? [];
    expect(mensajes[0]?.rol).toBe("sistema");
    expect(mensajes.at(-1)).toEqual({ rol: "usuario", contenido: "¿Qué debo reponer?" });
    const contenidos = mensajes.map((m) => m.contenido ?? "");
    expect(contenidos.some((contenido) => contenido.includes("turno 29"))).toBe(true);
    expect(contenidos.some((contenido) => contenido.includes("turno 0"))).toBe(false);
    expect(mensajes.length).toBeLessThanOrEqual(14);
  });

  it("rechaza una pregunta vacía o demasiado larga sin llamar al modelo", async () => {
    const cliente = crearClienteFalso([texto("no debería")]);
    expect(await responderAlDueno(opciones(cliente, { pregunta: "   " }))).toEqual({ ok: false, motivo: "pregunta_invalida" });
    expect(await responderAlDueno(opciones(cliente, { pregunta: "a".repeat(2001) }))).toEqual({ ok: false, motivo: "pregunta_invalida" });
    expect(cliente.peticiones).toHaveLength(0);
  });

  it("sin cliente o sin saldo no hay respuesta y dice por qué", async () => {
    expect(await responderAlDueno(opciones(null))).toEqual({ ok: false, motivo: "sin_cliente" });
    const cliente = crearClienteFalso([texto("no debería")]);
    expect(await responderAlDueno(opciones(cliente, { saldoEnMicrodolares: 0 }))).toEqual({ ok: false, motivo: "sin_presupuesto" });
    expect(cliente.peticiones).toHaveLength(0);
  });

  it("si el modelo falla, devuelve el motivo y no lanza", async () => {
    const cliente = { peticiones: [], responder: () => Promise.reject(new Error("caído")) };
    expect(await responderAlDueno(opciones(cliente))).toEqual({ ok: false, motivo: "fallo_del_modelo" });
  });

  it("una respuesta vacía del modelo no cuenta como respuesta", async () => {
    const cliente = crearClienteFalso([{ texto: null, llamadas: [], uso, cortada: false }]);
    expect(await responderAlDueno(opciones(cliente))).toEqual({ ok: false, motivo: "respuesta_vacia" });
  });
});
