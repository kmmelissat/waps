import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { corridaAgente, movimientoInventario, pedido, propuestaAgente, transicionDeEstado, usuario } from "@/datos/esquema";
import { consultarHistorial } from "@/datos/historial/consultar";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
let otraPersonaId: string;
let pedidoId: string;

const dia = (texto: string) => new Date(`${texto}T12:00:00.000Z`);

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  const [otra] = await db.insert(usuario).values({ nombre: "Lucía", correo: "lucia@prueba.test", claveHash: "x", rol: "sucursal" }).returning({ id: usuario.id });
  otraPersonaId = otra?.id ?? "";
  const [creado] = await db.insert(pedido).values({ codigo: "P-1", sucursalId: e.norteId, clienteNombre: "Ana", estado: "pagado" }).returning({ id: pedido.id });
  pedidoId = creado?.id ?? "";
  await db.insert(movimientoInventario).values([
    { tipo: "entrada", productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 5, motivo: "Compra", usuarioId: e.usuarioId, creadoEn: dia("2026-03-01") },
    { tipo: "ajuste", productoId: e.accesorioId, sucursalId: e.norteId, cantidad: -1, motivo: "Merma", usuarioId: otraPersonaId, creadoEn: dia("2026-03-05") },
    { tipo: "salida", productoId: e.accesorioId, sucursalId: e.centroId, cantidad: -1, creadoEn: dia("2026-03-09") },
  ]);
  await db.insert(transicionDeEstado).values({ entidad: "pedido", entidadId: pedidoId, de: "reservado", a: "pagado", usuarioId: otraPersonaId, motivo: null, creadoEn: dia("2026-03-07") });
  const [corrida] = await db.insert(corridaAgente).values({ usoIa: false, motivoSinIa: "prueba" }).returning({ id: corridaAgente.id });
  const [propuesta] = await db
    .insert(propuestaAgente)
    .values({
      corridaId: corrida?.id ?? "",
      tipo: "traslado",
      estado: "aprobada",
      clave: "k1",
      datos: {},
      explicacion: "Norte se queda sin stock",
      sucursalOrigenId: e.centroId,
      sucursalDestinoId: e.norteId,
      propuestaPorId: e.usuarioId,
      decididaPorId: e.usuarioId,
      decididaEn: dia("2026-03-08"),
      venceEn: dia("2026-03-20"),
    })
    .returning({ id: propuestaAgente.id });
  await db.insert(transicionDeEstado).values({ entidad: "propuesta", entidadId: propuesta?.id ?? "", de: "propuesta", a: "aprobada", usuarioId: e.usuarioId, motivo: null, creadoEn: dia("2026-03-08") });
});
afterAll(async () => {
  await conexion.end();
});

const pedir = (filtro: Partial<Parameters<typeof consultarHistorial>[1]> = {}) => consultarHistorial(db, { limite: 50, ...filtro });

describe("historial", () => {
  it("junta movimientos, pedidos y decisiones del agente, del más nuevo al más viejo", async () => {
    const { filas } = await pedir();
    expect(filas.map((f) => f.tipo)).toEqual(["salida", "agente", "pedido", "ajuste", "entrada"]);
  });

  it("dice quién, cuándo, dónde y por qué", async () => {
    const { filas } = await pedir();
    const ajuste = filas.find((f) => f.tipo === "ajuste");
    expect(ajuste).toMatchObject({ autor: "Lucía", motivo: "Merma", sucursal: "Sucursal Norte" });
    const pedidoCambiado = filas.find((f) => f.tipo === "pedido");
    expect(pedidoCambiado).toMatchObject({ autor: "Lucía", sucursal: "Sucursal Norte" });
    expect(pedidoCambiado?.detalle).toContain("P-1");
    const decision = filas.find((f) => f.tipo === "agente");
    expect(decision?.motivo).toBe("Norte se queda sin stock");
  });

  it("los movimientos sin autor salen sin autor", async () => {
    const { filas } = await pedir({ tipo: "salida" });
    expect(filas).toHaveLength(1);
    expect(filas[0]?.autor).toBeNull();
  });

  it("filtra por fecha, sucursal, usuario y tipo", async () => {
    expect((await pedir({ desde: dia("2026-03-06") })).filas).toHaveLength(3);
    expect((await pedir({ hasta: dia("2026-03-05") })).filas.map((f) => f.tipo)).toEqual(["ajuste", "entrada"]);
    expect((await pedir({ sucursalId: e.centroId })).filas.map((f) => f.tipo)).toEqual(["salida", "agente", "entrada"]);
    expect((await pedir({ usuarioId: otraPersonaId })).filas.map((f) => f.tipo)).toEqual(["pedido", "ajuste"]);
    expect((await pedir({ tipo: "agente" })).filas).toHaveLength(1);
  });

  it("pagina con el cursor y avisa si hay más", async () => {
    const primera = await pedir({ limite: 2 });
    expect(primera.filas).toHaveLength(2);
    expect(primera.siguiente).not.toBeNull();
    const segunda = await pedir({ limite: 2, antesDe: primera.siguiente });
    expect(segunda.filas.map((f) => f.tipo)).toEqual(["pedido", "ajuste"]);
    const tercera = await pedir({ limite: 2, antesDe: segunda.siguiente });
    expect(tercera.filas.map((f) => f.tipo)).toEqual(["entrada"]);
    expect(tercera.siguiente).toBeNull();
  });
});
