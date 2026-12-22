import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { estadosDeOrdenDeCompra, estadosDePropuesta } from "@/config/estados";
import { obtenerActorAgente } from "@/datos/agente/actor";
import { cerrarCorrida, gastoDeApiEntre, iniciarCorrida } from "@/datos/agente/corridas";
import { decidirPropuesta } from "@/datos/agente/decidir";
import { cancelarOrdenDeCompra, cantidadesEnCamino, gastoComprometidoEnCompras, recibirOrdenDeCompra } from "@/datos/agente/ordenes";
import { aNuevaPropuesta, guardarPropuestas, listarPropuestas, vencerPropuestas, type NuevaPropuesta } from "@/datos/agente/propuestas";
import { estadosDeOrdenDeCompraGuardados, estadosDePropuestaGuardados, existencia, ordenDeCompra, propuestaAgente, transicionDeEstado } from "@/datos/esquema";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { buscarUsuarioPorCorreo } from "@/datos/usuarios";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { usuario } from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(20);
let e: Escenario;
let agenteId: string;
let corridaId: string;
const ahora = new Date("2026-12-21T12:00:00Z");
const enDosDias = new Date("2026-12-23T12:00:00Z");

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  agenteId = await obtenerActorAgente(db);
  corridaId = await iniciarCorrida(db);
});
afterAll(async () => {
  await conexion.end();
});

const dueno = () => ({ id: e.usuarioId, rol: "dueno" as const });

async function stock(sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId,
    cantidad: cantidadPositiva(cantidad),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
}

function propuestaDeTraslado(cantidad: number, venceEn = enDosDias) {
  const datos = {
    tipo: "traslado" as const,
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
  };
  return { nueva: aNuevaPropuesta(datos, "Mover stock"), venceEn };
}

function propuestaDeCompra() {
  return aNuevaPropuesta(
    {
      tipo: "compra",
      productoId: e.accesorioId,
      producto: "Cable",
      sucursalId: e.norteId,
      sucursal: "Norte",
      cantidad: 8,
      proveedorId: e.proveedorId,
      proveedor: "Proveedor Uno",
      costoUnitario: 100,
      costoTotal: 800,
      disponible: 0,
      enCamino: 0,
      puntoDeReorden: 5,
      diasQueAlcanza: 1,
    },
    "Comprar",
  );
}

async function guardar(nuevas: readonly NuevaPropuesta[], venceEn = enDosDias) {
  await guardarPropuestas(db, { corridaId, agenteId, venceEn, propuestas: nuevas });
  const filas = await db.select().from(propuestaAgente).where(eq(propuestaAgente.estado, "propuesta"));
  return filas.map((fila) => fila.id);
}

async function unaPropuesta(nueva: NuevaPropuesta, venceEn = enDosDias): Promise<string> {
  const [id] = await guardar([nueva], venceEn);
  if (id === undefined) throw new Error("sin propuesta");
  return id;
}

async function estadoDe(id: string) {
  const [fila] = await db.select().from(propuestaAgente).where(eq(propuestaAgente.id, id));
  return fila;
}

describe("estados y actor", () => {
  it("las listas del esquema coinciden con las máquinas de estados", () => {
    expect([...estadosDePropuestaGuardados].sort()).toEqual(Object.keys(estadosDePropuesta.transiciones).sort());
    expect([...estadosDeOrdenDeCompraGuardados].sort()).toEqual(Object.keys(estadosDeOrdenDeCompra.transiciones).sort());
  });

  it("el agente es un usuario único sin acceso al inicio de sesión", async () => {
    expect(await obtenerActorAgente(db)).toBe(agenteId);
    expect(await db.select().from(usuario).where(eq(usuario.rol, "agente"))).toHaveLength(1);
    const [fila] = await db.select().from(usuario).where(eq(usuario.id, agenteId));
    expect(fila).toBeDefined();
    const encontrado = await buscarUsuarioPorCorreo(db, fila?.correo ?? "");
    expect(await bcrypt.compare("", encontrado?.claveHash ?? "")).toBe(false);
    expect(await bcrypt.compare("sin-acceso", encontrado?.claveHash ?? "")).toBe(false);
  });
});

describe("guardar y vencer propuestas", () => {
  it("no repite una propuesta abierta pero sí una vencida", async () => {
    const { nueva } = propuestaDeTraslado(3);
    const primera = await guardarPropuestas(db, { corridaId, agenteId, venceEn: enDosDias, propuestas: [nueva, nueva] });
    expect(primera).toEqual({ guardadas: 1, repetidas: 1 });
    expect(await vencerPropuestas(db, new Date("2026-12-24T00:00:00Z"))).toBe(1);
    const segunda = await guardarPropuestas(db, { corridaId, agenteId, venceEn: enDosDias, propuestas: [nueva] });
    expect(segunda.guardadas).toBe(1);
  });

  it("vencer deja el historial y no toca las vigentes", async () => {
    const id = await unaPropuesta(propuestaDeTraslado(3).nueva);
    expect(await vencerPropuestas(db, ahora)).toBe(0);
    expect(await vencerPropuestas(db, enDosDias)).toBe(1);
    expect((await estadoDe(id))?.estado).toBe("vencida");
    const historial = await db.select().from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, id));
    expect(historial.map((t) => t.a)).toEqual(["vencida"]);
  });
});

describe("decidir", () => {
  it("aprobar un traslado lo ejecuta, guarda quién aprobó y deja el inventario cuadrado", async () => {
    await stock(e.centroId, 10);
    const id = await unaPropuesta(propuestaDeTraslado(4).nueva);
    const resultado = await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora });
    expect(resultado).toMatchObject({ ok: true, estado: "ejecutada" });
    const fila = await estadoDe(id);
    expect(fila).toMatchObject({ estado: "ejecutada", decididaPorId: e.usuarioId, propuestaPorId: agenteId });
    const existencias = await db.select().from(existencia).where(eq(existencia.sucursalId, e.norteId));
    expect(existencias[0]?.cantidad).toBe(4);
    expect(await conciliar(db)).toEqual([]);
    const historial = await db.select().from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, id));
    expect(historial.map((t) => t.a).sort()).toEqual(["aprobada", "ejecutada"]);
  });

  it("50 aprobaciones simultáneas ejecutan una sola vez", async () => {
    await stock(e.centroId, 10);
    const id = await unaPropuesta(propuestaDeTraslado(4).nueva);
    const resultados = await Promise.all(
      Array.from({ length: 50 }, () => decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora })),
    );
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.filter((r) => !r.ok && r.motivo === "ya_aplicada").length).toBeGreaterThan(0);
    const [origen] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect(origen?.cantidad).toBe(6);
    expect(await conciliar(db)).toEqual([]);
  });

  it("si el stock cambió, queda fallida con el motivo y no ejecuta nada", async () => {
    await stock(e.centroId, 2);
    const id = await unaPropuesta(propuestaDeTraslado(4).nueva);
    const resultado = await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora });
    expect(resultado).toEqual({ ok: true, estado: "fallida", motivoDeFallo: "sin_stock" });
    expect(await estadoDe(id)).toMatchObject({ estado: "fallida", motivoDeFallo: "sin_stock" });
    const [origen] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect(origen?.cantidad).toBe(2);
    expect(await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "transicion_no_permitida" });
  });

  it("rechazar no ejecuta; vencida, rechazada y ejecutada no se aprueban", async () => {
    await stock(e.centroId, 10);
    const rechazada = await unaPropuesta(propuestaDeTraslado(1).nueva);
    expect(await decidirPropuesta(db, { propuestaId: rechazada, persona: dueno(), decision: "rechazar", motivo: "no", ahora })).toEqual({ ok: true, estado: "rechazada" });
    expect((await estadoDe(rechazada))?.decididaPorId).toBe(e.usuarioId);
    expect(await decidirPropuesta(db, { propuestaId: rechazada, persona: dueno(), decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "transicion_no_permitida" });
    const vieja = await unaPropuesta(propuestaDeTraslado(2).nueva, new Date("2026-12-20T00:00:00Z"));
    expect(await decidirPropuesta(db, { propuestaId: vieja, persona: dueno(), decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "transicion_no_permitida" });
    expect((await estadoDe(vieja))?.estado).toBe("vencida");
    const [origen] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect(origen?.cantidad).toBe(10);
  });

  it("solo el dueño decide: ni sucursal, ni repartidor, ni el agente", async () => {
    await stock(e.centroId, 10);
    const id = await unaPropuesta(propuestaDeTraslado(1).nueva);
    const [sucursalUsuario] = await db
      .insert(usuario)
      .values({ nombre: "S", correo: "s@ejemplo.test", claveHash: "x", rol: "sucursal" })
      .returning({ id: usuario.id });
    for (const persona of [
      { id: sucursalUsuario?.id ?? "", rol: "sucursal" as const },
      { id: sucursalUsuario?.id ?? "", rol: "repartidor" as const },
    ]) {
      expect(await decidirPropuesta(db, { propuestaId: id, persona, decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "sin_permiso" });
    }
    expect(await decidirPropuesta(db, { propuestaId: id, persona: { id: agenteId, rol: "dueno" }, decision: "aprobar", ahora })).toEqual({ ok: false, motivo: "sin_permiso" });
    expect((await estadoDe(id))?.estado).toBe("propuesta");
  });

  it("solo el dueño ve las propuestas", async () => {
    await unaPropuesta(propuestaDeTraslado(1).nueva);
    expect(await listarPropuestas(db, { persona: { rol: "sucursal" } })).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(await listarPropuestas(db, { persona: { rol: "repartidor" } })).toEqual({ ok: false, motivo: "sin_permiso" });
    const vista = await listarPropuestas(db, { persona: { rol: "dueno" }, estados: ["propuesta"] });
    expect(vista.ok && vista.propuestas).toHaveLength(1);
  });
});

describe("compras", () => {
  it("aprobar una compra crea una orden pedida y recibirla suma el inventario", async () => {
    const id = await unaPropuesta(propuestaDeCompra());
    const aprobada = await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora });
    expect(aprobada).toMatchObject({ ok: true, estado: "ejecutada" });
    const [orden] = await db.select().from(ordenDeCompra);
    expect(orden).toMatchObject({ estado: "pedida", cantidad: 8, costoEstimadoCentavos: 800, propuestaId: id });
    expect(orden?.fechaEsperada.getTime()).toBe(ahora.getTime() + 5 * 86_400_000);
    expect(await cantidadesEnCamino(db)).toEqual([{ productoId: e.accesorioId, sucursalId: e.norteId, cantidad: 8 }]);
    expect(await gastoComprometidoEnCompras(db)).toBe(800);

    expect(await recibirOrdenDeCompra(db, { ordenId: orden?.id ?? "", persona: { id: e.usuarioId, rol: "sucursal" } })).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(await recibirOrdenDeCompra(db, { ordenId: orden?.id ?? "", persona: dueno() })).toEqual({ ok: true });
    expect(await recibirOrdenDeCompra(db, { ordenId: orden?.id ?? "", persona: dueno() })).toEqual({ ok: false, motivo: "ya_aplicada" });
    const [existe] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.norteId));
    expect(existe?.cantidad).toBe(8);
    expect(await gastoComprometidoEnCompras(db)).toBe(0);
    expect(await conciliar(db)).toEqual([]);
  });

  it("recibir un equipo por unidad exige un identificador por cada uno y no deja entradas a medias", async () => {
    const [orden] = await db
      .insert(ordenDeCompra)
      .values({
        proveedorId: e.proveedorId,
        productoId: e.equipoId,
        sucursalId: e.centroId,
        cantidad: 2,
        costoUnitarioCentavos: 100,
        costoEstimadoCentavos: 200,
        fechaEsperada: ahora,
        creadaPorId: e.usuarioId,
      })
      .returning({ id: ordenDeCompra.id });
    const ordenId = orden?.id ?? "";
    expect(await recibirOrdenDeCompra(db, { ordenId, persona: dueno(), identificadores: ["490154203237518"] })).toEqual({ ok: false, motivo: "linea_invalida" });
    expect(await recibirOrdenDeCompra(db, { ordenId, persona: dueno(), identificadores: ["490154203237518", "no-es-imei"] })).toMatchObject({ ok: false, motivo: "identificador_invalido" });
    expect((await db.select().from(ordenDeCompra))[0]?.estado).toBe("pedida");
    expect(await conciliar(db)).toEqual([]);
    expect(await recibirOrdenDeCompra(db, { ordenId, persona: dueno(), identificadores: ["490154203237518", "356938035643809"] })).toEqual({ ok: true });
    expect(await conciliar(db)).toEqual([]);
  });

  it("cancelar una orden la saca del camino y no se puede recibir", async () => {
    const id = await unaPropuesta(propuestaDeCompra());
    await decidirPropuesta(db, { propuestaId: id, persona: dueno(), decision: "aprobar", ahora });
    const [orden] = await db.select().from(ordenDeCompra);
    expect(await cancelarOrdenDeCompra(db, { ordenId: orden?.id ?? "", persona: dueno() })).toEqual({ ok: true });
    expect(await cantidadesEnCamino(db)).toEqual([]);
    expect(await recibirOrdenDeCompra(db, { ordenId: orden?.id ?? "", persona: dueno() })).toEqual({ ok: false, motivo: "transicion_no_permitida" });
  });
});

describe("corridas", () => {
  it("suma el gasto de las corridas del rango", async () => {
    await cerrarCorrida(db, corridaId, {
      completa: true,
      llamadasAlModelo: 2,
      llamadasAHerramientas: 3,
      tokensDeEntrada: 100,
      tokensDeSalida: 50,
      costoCentavos: 7,
      usoIa: true,
      motivoSinIa: null,
    });
    const desde = new Date(Date.now() - 3_600_000);
    const hasta = new Date(Date.now() + 3_600_000);
    expect(await gastoDeApiEntre(db, desde, hasta)).toBe(7);
    expect(await gastoDeApiEntre(db, new Date(Date.now() + 1000), new Date(Date.now() + 2000))).toBe(0);
  });
});
