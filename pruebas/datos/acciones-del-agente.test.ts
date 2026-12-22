import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { obtenerActorAgente } from "@/datos/agente/actor";
import { iniciarCorrida } from "@/datos/agente/corridas";
import { aNuevaPropuesta, guardarPropuestas } from "@/datos/agente/propuestas";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { esquemaPropuesta } from "@/dominio/agente/propuestas";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { aprobarPropuesta, listarPropuestas, rechazarPropuesta } = await import("@/servidor/acciones/agente");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

async function crear(cantidad: number, tipo: "traslado" | "aviso" = "traslado"): Promise<string> {
  const propuesta =
    tipo === "traslado"
      ? esquemaPropuesta.parse({
          tipo: "traslado",
          productoId: e.accesorioId,
          producto: "Cable",
          origenId: e.centroId,
          origen: "Centro",
          destinoId: e.norteId,
          destino: "Norte",
          cantidad,
          disponibleOrigen: 10,
          puntoDeReordenOrigen: 2,
          disponibleDestino: 0,
          puntoDeReordenDestino: 5,
        })
      : esquemaPropuesta.parse({ tipo: "aviso", motivo: "inventario_no_cuadra", productoId: e.accesorioId, producto: "Cable" });
  const agenteId = await obtenerActorAgente(db);
  const corridaId = await iniciarCorrida(db);
  await guardarPropuestas(db, { corridaId, agenteId, venceEn: new Date(Date.now() + 86_400_000), propuestas: [aNuevaPropuesta(propuesta, "Explicación de prueba.")] });
  const lista = await listarPropuestas({});
  if (!lista.ok) throw new Error("sin lista");
  const abierta = lista.datos.abiertas.find((fila) => fila.tipo === tipo);
  if (abierta === undefined) throw new Error("sin propuesta");
  return abierta.id;
}

function como(rol: "dueno" | "sucursal" | "repartidor") {
  sesion.actual = { id: e.usuarioId, nombre: "P", rol, sucursalesIds: rol === "sucursal" ? [e.centroId] : [] };
}

describe("acciones del agente", () => {
  it("sin sesión o sin ser dueño no se ve ni se decide nada", async () => {
    expect(await listarPropuestas({})).toEqual({ ok: false, error: "sin_sesion" });
    for (const rol of ["sucursal", "repartidor"] as const) {
      como(rol);
      expect(await listarPropuestas({})).toEqual({ ok: false, error: "no_autorizado" });
      expect(await aprobarPropuesta({ propuestaId: crypto.randomUUID() })).toEqual({ ok: false, error: "no_autorizado" });
      expect(await rechazarPropuesta({ propuestaId: crypto.randomUUID() })).toEqual({ ok: false, error: "no_autorizado" });
    }
  });

  it("el dueño ve la propuesta con su título, explicación y consecuencia", async () => {
    como("dueno");
    await crear(3);
    const lista = await listarPropuestas({});
    expect(lista.ok && lista.datos.abiertas[0]).toMatchObject({ titulo: "Trasladar 3 de Cable", tipoTexto: "Traslado", explicacion: "Explicación de prueba." });
    expect(lista.ok && lista.datos.abiertas[0]?.consecuencia).toContain("stock se mueve");
  });

  it("aprobar mueve el stock una sola vez aunque se apruebe dos veces", async () => {
    como("dueno");
    const id = await crear(4);
    expect(await aprobarPropuesta({ propuestaId: id })).toEqual({ ok: true, datos: { estado: "ejecutada" } });
    expect(await aprobarPropuesta({ propuestaId: id })).toMatchObject({ ok: false, error: "rechazado", detalle: "ya_aplicada" });
    const lista = await listarPropuestas({});
    expect(lista.ok && lista.datos.abiertas).toHaveLength(0);
    expect(lista.ok && lista.datos.recientes[0]).toMatchObject({ estadoTexto: "Aprobada y hecha" });
  });

  it("si el stock no alcanza, queda fallida con el motivo y no mueve nada", async () => {
    como("dueno");
    const id = await crear(500);
    expect(await aprobarPropuesta({ propuestaId: id })).toEqual({ ok: true, datos: { estado: "fallida" } });
    const lista = await listarPropuestas({});
    expect(lista.ok && lista.datos.recientes[0]).toMatchObject({ estadoTexto: "No se pudo hacer", resultado: "No se pudo hacer: El stock cambió y ya no alcanza" });
  });

  it("rechazar y descartar un aviso no ejecutan nada", async () => {
    como("dueno");
    const traslado = await crear(2);
    expect(await rechazarPropuesta({ propuestaId: traslado })).toEqual({ ok: true, datos: { estado: "rechazada" } });
    const aviso = await crear(0, "aviso");
    expect(await rechazarPropuesta({ propuestaId: aviso })).toEqual({ ok: true, datos: { estado: "rechazada" } });
    expect(await rechazarPropuesta({ propuestaId: aviso })).toMatchObject({ ok: false, error: "rechazado", detalle: "transicion_no_permitida" });
  });

  it("una propuesta que no existe se rechaza y una entrada mal formada no llega a la base", async () => {
    como("dueno");
    expect(await aprobarPropuesta({ propuestaId: crypto.randomUUID() })).toMatchObject({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    expect(await aprobarPropuesta({ propuestaId: "no-es-un-id" })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});
