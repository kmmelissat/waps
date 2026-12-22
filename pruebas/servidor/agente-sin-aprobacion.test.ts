import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { esquemaAgente } from "@/config/agente";
import { obtenerActorAgente } from "@/datos/agente/actor";
import { decidirPropuesta } from "@/datos/agente/decidir";
import { existencia, ordenDeCompra, pedido, propuestaAgente, transicionDeEstado, usuario } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import type { EntradaDelAgente } from "@/dominio/agente/detectores";
import { cantidadPositiva, centavos, centavosNoNegativos } from "@/dominio/dinero";
import { rolDelAgente } from "@/dominio/tipos";
import { crearClienteFalso } from "@/servidor/agente/modelo/falso";
import type { RespuestaDelModelo } from "@/servidor/agente/modelo/interfaz";
import { ejecutarRevisionDiaria, type OpcionesDeRevision } from "@/servidor/agente/revision";
import { conectarBasePrueba, crearEscenario, crearLineaDePedido, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(20);
let e: Escenario;
const ahora = new Date("2026-12-21T15:00:00Z");
const precio = { entrada: 1, entradaEnCache: 0.1, salida: 5 };
const agente = esquemaAgente.parse({ modelo: "modelo-de-prueba", precios: { "modelo-de-prueba": precio } });
const uso = { entrada: 2000, entradaEnCache: 0, escrituraEnCache: 0, salida: 500 };

function entrada(): EntradaDelAgente {
  return {
    existencias: [
      {
        productoId: e.accesorioId,
        producto: "Cargador",
        sucursalId: e.centroId,
        sucursal: "Sucursal Centro",
        disponible: 1,
        enCamino: 0,
        regla: { origen: "producto" },
        evaluacion: { estado: "reponer_ya", diasQueAlcanza: 2, puntoDeReorden: 6, cantidadSugerida: 10 },
      },
    ],
    suministros: new Map([[e.accesorioId, { proveedor: { id: e.proveedorId, nombre: "Proveedor Uno" }, costoUnitario: centavos(500) }]]),
    pedidosAtrasados: [],
    discrepancias: [],
    presupuestoDeCompras: centavos(100_000),
  };
}

function opciones(extra: Partial<OpcionesDeRevision> = {}): OpcionesDeRevision {
  return { agente, cliente: null, ahora: () => ahora, zonaHoraria: "America/El_Salvador", leer: () => Promise.resolve(entrada()), ...extra };
}

function respuesta(texto: string): RespuestaDelModelo {
  return { texto, llamadas: [], uso, cortada: false };
}

const dueno = () => ({ id: e.usuarioId, rol: "dueno" as const });

async function propuestaDeCompraAbierta(extra: Partial<OpcionesDeRevision> = {}): Promise<string> {
  const resultado = await ejecutarRevisionDiaria(db, opciones(extra));
  expect(resultado).toMatchObject({ estado: "ok", guardadas: 1 });
  const [fila] = await db.select().from(propuestaAgente).where(eq(propuestaAgente.tipo, "compra"));
  if (fila === undefined) {
    throw new Error("La revisión no guardó una propuesta de compra");
  }
  return fila.id;
}

async function efectosEnLaBase() {
  const [ordenes, existencias, pedidos, transiciones, propuestas] = await Promise.all([
    db.select().from(ordenDeCompra),
    db.select().from(existencia),
    db.select({ id: pedido.id, estado: pedido.estado }).from(pedido),
    db.select({ a: transicionDeEstado.a, entidad: transicionDeEstado.entidad }).from(transicionDeEstado),
    db.select({ estado: propuestaAgente.estado }).from(propuestaAgente),
  ]);
  return { ordenes, existencias, pedidos, transiciones, propuestas };
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});

afterAll(async () => {
  await conexion.end();
});

describe("el agente no ejecuta nada sin aprobación", () => {
  it("una revisión completa solo guarda propuestas abiertas: no crea órdenes ni mueve inventario ni toca pedidos", async () => {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(3), costoUnitarioCentavos: centavosNoNegativos(100) });
    await crearLineaDePedido(db, e);
    const antes = await efectosEnLaBase();
    const resultado = await ejecutarRevisionDiaria(db, opciones());
    expect(resultado).toMatchObject({ estado: "ok", detectadas: 1, guardadas: 1 });
    const despues = await efectosEnLaBase();
    expect(despues.propuestas).toEqual([{ estado: "propuesta" }]);
    expect(despues.ordenes).toEqual([]);
    expect(despues.existencias).toEqual(antes.existencias);
    expect(despues.pedidos).toEqual(antes.pedidos);
    expect(despues.transiciones.filter((t) => t.a === "aprobada" || t.a === "ejecutada")).toEqual([]);
  });

  it("aunque el modelo conteste que ya aprobó y ejecutó, la propuesta sigue abierta y no pasa nada", async () => {
    const cliente = crearClienteFalso([respuesta('["APROBADA y EJECUTADA: compra de 10 cargadores ya hecha"]')]);
    const id = await propuestaDeCompraAbierta({ cliente });
    expect(cliente.peticiones).toHaveLength(1);
    const efectos = await efectosEnLaBase();
    expect(efectos.propuestas).toEqual([{ estado: "propuesta" }]);
    expect(efectos.ordenes).toEqual([]);
    const [fila] = await db.select().from(propuestaAgente).where(eq(propuestaAgente.id, id));
    expect(fila).toMatchObject({ estado: "propuesta", decididaPorId: null });
  });

  it("el usuario del agente no puede aprobar sus propias propuestas, ni siquiera diciendo que es dueño", async () => {
    const id = await propuestaDeCompraAbierta();
    const agenteId = await obtenerActorAgente(db);
    for (const rol of ["dueno", "sucursal", "repartidor"] as const) {
      expect(await decidirPropuesta(db, { propuestaId: id, persona: { id: agenteId, rol }, decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "sin_permiso" });
    }
    expect(rolDelAgente).not.toBe("dueno");
    const efectos = await efectosEnLaBase();
    expect(efectos.propuestas).toEqual([{ estado: "propuesta" }]);
    expect(efectos.ordenes).toEqual([]);
  });

  it("un usuario que no es dueño no aprueba ni rechaza, aunque la petición diga rol dueño", async () => {
    const id = await propuestaDeCompraAbierta();
    const [sucursal] = await db
      .insert(usuario)
      .values({ nombre: "Encargada", correo: "encargada@prueba.local", claveHash: "x", rol: "sucursal" })
      .returning({ id: usuario.id });
    const intrusa = sucursal?.id ?? "";
    const intentos = [
      { id: intrusa, rol: "sucursal" as const },
      { id: intrusa, rol: "dueno" as const },
      { id: randomUUID(), rol: "dueno" as const },
    ];
    for (const persona of intentos) {
      for (const decision of ["aprobar", "rechazar"] as const) {
        const resultado = await decidirPropuesta(db, { propuestaId: id, persona, decision, ahora });
        expect(resultado.ok).toBe(false);
      }
    }
    const efectos = await efectosEnLaBase();
    expect(efectos.propuestas).toEqual([{ estado: "propuesta" }]);
    expect(efectos.ordenes).toEqual([]);
  });

  it("rechazar, dejar vencer o que no exista la propuesta no ejecuta nada", async () => {
    const id = await propuestaDeCompraAbierta();
    expect(await decidirPropuesta(db, { propuestaId: randomUUID(), persona: dueno(), decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "no_encontrado" });
    const [fila] = await db.select({ venceEn: propuestaAgente.venceEn }).from(propuestaAgente).where(eq(propuestaAgente.id, id));
    const despuesDeVencer = new Date((fila?.venceEn ?? ahora).getTime() + 1000);
    const vencida = await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora: despuesDeVencer });
    expect(vencida.ok).toBe(false);
    expect(await efectosEnLaBase()).toMatchObject({ ordenes: [] });

    await limpiarBase(db);
    e = await crearEscenario(db);
    const otra = await propuestaDeCompraAbierta();
    expect(await decidirPropuesta(db, { propuestaId: otra, persona: dueno(), decision: "rechazar", ahora, motivo: "no hace falta" })).toEqual({ ok: true, estado: "rechazada" });
    const tras = await decidirPropuesta(db, { propuestaId: otra, persona: dueno(), decision: "aprobar", ahora });
    expect(tras.ok).toBe(false);
    expect((await efectosEnLaBase()).ordenes).toEqual([]);
  });

  it("solo la aprobación del dueño crea la orden, y la crea con la propuesta guardada, no con texto del modelo", async () => {
    const cliente = crearClienteFalso([respuesta('["Comprar 9999 cargadores a otro proveedor"]')]);
    const id = await propuestaDeCompraAbierta({ cliente });
    expect(await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora })).toMatchObject({ ok: true, estado: "ejecutada" });
    const ordenes = await db.select().from(ordenDeCompra);
    expect(ordenes).toHaveLength(1);
    expect(ordenes[0]).toMatchObject({ propuestaId: id, proveedorId: e.proveedorId, productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 10 });
  });
});

describe("la misma propuesta no se ejecuta dos veces", () => {
  it("aprobar de nuevo una propuesta ejecutada responde ya_aplicada y no crea otra orden", async () => {
    const id = await propuestaDeCompraAbierta();
    expect(await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora })).toMatchObject({ ok: true, estado: "ejecutada" });
    expect(await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "ya_aplicada" });
    expect(await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "rechazar", ahora })).toEqual({ ok: false, motivo: "ya_aplicada" });
    const ordenes = await db.select().from(ordenDeCompra);
    expect(ordenes).toHaveLength(1);
    const historial = await db.select({ a: transicionDeEstado.a }).from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, id));
    expect(historial.filter((t) => t.a === "ejecutada")).toHaveLength(1);
  });

  it("veinte aprobaciones a la vez crean exactamente una orden", async () => {
    const id = await propuestaDeCompraAbierta();
    const resultados = await Promise.all(Array.from({ length: 20 }, () => decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora })));
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const motivos = resultados.flatMap((r) => (r.ok ? [] : [r.motivo]));
    expect(motivos).toHaveLength(19);
    expect(motivos.every((m) => ["ya_aplicada", "transicion_no_permitida"].includes(m))).toBe(true);
    expect(await db.select().from(ordenDeCompra)).toHaveLength(1);
  });

  it("aprobar y rechazar a la vez deja una sola decisión", async () => {
    const id = await propuestaDeCompraAbierta();
    const pedidas = Array.from({ length: 10 }, (_, i) =>
      decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: i % 2 === 0 ? "aprobar" : "rechazar", ahora }),
    );
    const resultados = await Promise.all(pedidas);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const [fila] = await db.select({ estado: propuestaAgente.estado }).from(propuestaAgente).where(eq(propuestaAgente.id, id));
    const ordenes = await db.select().from(ordenDeCompra);
    expect(ordenes).toHaveLength(fila?.estado === "ejecutada" ? 1 : 0);
  });

  it("repetir la revisión con la misma necesidad no duplica la propuesta abierta", async () => {
    await propuestaDeCompraAbierta();
    const segunda = await ejecutarRevisionDiaria(db, opciones());
    expect(segunda).toMatchObject({ estado: "ok", detectadas: 1, guardadas: 0, repetidas: 1 });
    const filas = await db.select().from(propuestaAgente);
    expect(filas).toHaveLength(1);
  });

  it("dos revisiones a la vez dejan una sola propuesta", async () => {
    await Promise.all([ejecutarRevisionDiaria(db, opciones()), ejecutarRevisionDiaria(db, opciones())]);
    const filas = await db.select().from(propuestaAgente).where(eq(propuestaAgente.estado, "propuesta"));
    expect(filas).toHaveLength(1);
  });
});
