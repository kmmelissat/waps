import { and, asc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { asignarRepartidor, cambiarDireccion, cambiarEntrega, crearEntrega, type PersonaDeEntregas } from "@/datos/entregas/cambios";
import { listarEntregas, listarPedidosSinEntrega, listarRepartidores, seguimientoPorToken } from "@/datos/entregas/consultas";
import { entrega, existencia, pedido, transicionDeEstado, usuario } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
let dueno: PersonaDeEntregas;
let luis: PersonaDeEntregas;
let ana: PersonaDeEntregas;

async function crearRepartidor(nombre: string, activo = true): Promise<PersonaDeEntregas> {
  const [fila] = await db
    .insert(usuario)
    .values({ nombre, correo: `${nombre.toLowerCase().replaceAll(" ", ".")}@ejemplo.test`, claveHash: "x", rol: "repartidor", activo })
    .returning({ id: usuario.id });
  if (fila === undefined) throw new Error("No se creó el repartidor");
  return { id: fila.id, rol: "repartidor", sucursalesIds: [] };
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  dueno = { id: e.usuarioId, rol: "dueno", sucursalesIds: [] };
  luis = await crearRepartidor("Luis Ramos");
  ana = await crearRepartidor("Ana Paz");
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

let contador = 0;

async function pedidoNuevo(conEntrega = true): Promise<{ readonly pedidoId: string; readonly entregaId: string; readonly token: string }> {
  contador += 1;
  const token = `token-de-entrega-de-prueba-${contador}`;
  const creado = await crearPedido(db, {
    sucursalId: e.centroId,
    clienteNombre: "Marta Ruiz",
    clienteTelefono: "7000-0000",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(2) }],
    ahora: new Date(),
    ...(conEntrega ? { entrega: { direccion: "Calle Los Pinos 12", token } } : {}),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  const [fila] = await db.select({ id: entrega.id }).from(entrega).where(eq(entrega.pedidoId, creado.pedidoId));
  return { pedidoId: creado.pedidoId, entregaId: fila?.id ?? "", token };
}

async function avanzarPedido(pedidoId: string, ...pasos: string[]) {
  for (const a of pasos) {
    const cambio = await cambiarEstadoDePedido(db, { id: pedidoId, a, usuarioId: e.usuarioId, soloDesde: "cualquiera" });
    expect(cambio).toEqual({ ok: true });
  }
}

const estadoDeEntrega = async (id: string) => (await db.select().from(entrega).where(eq(entrega.id, id)))[0];
const estadoDePedido = async (id: string) => (await db.select().from(pedido).where(eq(pedido.id, id)))[0]?.estado;

describe("asignar repartidor", () => {
  it("asigna una entrega pendiente y queda en el historial", async () => {
    const { entregaId } = await pedidoNuevo();
    expect(await asignarRepartidor(db, { entregaId, repartidorId: luis.id, persona: dueno })).toEqual({ ok: true });
    expect(await estadoDeEntrega(entregaId)).toMatchObject({ estado: "asignada", repartidorId: luis.id });
    const historial = await db
      .select({ a: transicionDeEstado.a })
      .from(transicionDeEstado)
      .where(and(eq(transicionDeEstado.entidad, "entrega"), eq(transicionDeEstado.entidadId, entregaId)))
      .orderBy(asc(transicionDeEstado.creadoEn));
    expect(historial.map((h) => h.a)).toEqual(["pendiente", "asignada"]);
  });

  it("rechaza a quien no es repartidor activo", async () => {
    const { entregaId } = await pedidoNuevo();
    const inactivo = await crearRepartidor("Sin Turno", false);
    for (const repartidorId of [e.usuarioId, inactivo.id]) {
      expect(await asignarRepartidor(db, { entregaId, repartidorId, persona: dueno })).toEqual({ ok: false, motivo: "repartidor_invalido" });
    }
    expect((await estadoDeEntrega(entregaId))?.estado).toBe("pendiente");
  });

  it("una sucursal no toca las entregas de otra", async () => {
    const { entregaId } = await pedidoNuevo();
    const deNorte: PersonaDeEntregas = { id: e.usuarioId, rol: "sucursal", sucursalesIds: [e.norteId] };
    expect(await asignarRepartidor(db, { entregaId, repartidorId: luis.id, persona: deNorte })).toEqual({ ok: false, motivo: "no_encontrado" });
    expect(await cambiarEntrega(db, { entregaId, a: "cancelada", persona: deNorte })).toEqual({ ok: false, motivo: "no_encontrado" });
    expect(await cambiarDireccion(db, { entregaId, direccion: "Otra calle 99", persona: deNorte })).toEqual({ ok: false, motivo: "no_encontrado" });
  });

  it("quitar al repartidor la deja pendiente y sin nadie", async () => {
    const { entregaId } = await pedidoNuevo();
    await asignarRepartidor(db, { entregaId, repartidorId: luis.id, persona: dueno });
    expect(await cambiarEntrega(db, { entregaId, a: "pendiente", persona: dueno })).toEqual({ ok: true });
    expect(await estadoDeEntrega(entregaId)).toMatchObject({ estado: "pendiente", repartidorId: null });
  });
});

describe("el recorrido del repartidor", () => {
  async function asignada(...pasos: string[]) {
    const nuevo = await pedidoNuevo();
    await asignarRepartidor(db, { entregaId: nuevo.entregaId, repartidorId: luis.id, persona: dueno });
    if (pasos.length > 0) await avanzarPedido(nuevo.pedidoId, ...pasos);
    return nuevo;
  }

  it("no sale si el pedido no está preparado", async () => {
    const { entregaId } = await asignada("pagado");
    expect(await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis })).toEqual({ ok: false, motivo: "pedido_no_preparado" });
    expect((await estadoDeEntrega(entregaId))?.estado).toBe("asignada");
  });

  it("al entregar, el pedido queda entregado y el stock reservado sale", async () => {
    const { entregaId, pedidoId } = await asignada("pagado", "preparado");
    expect(await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis })).toEqual({ ok: true });
    expect(await cambiarEntrega(db, { entregaId, a: "entregada", persona: luis })).toEqual({ ok: true });
    expect((await estadoDeEntrega(entregaId))?.estado).toBe("entregada");
    expect(await estadoDePedido(pedidoId)).toBe("entregado");
    const [stock] = await db.select().from(existencia).where(eq(existencia.productoId, e.accesorioId));
    expect(stock).toMatchObject({ cantidad: 8, reservada: 0 });
  });

  it("si el pedido ya se marcó entregado, la entrega se puede cerrar sin descontar dos veces", async () => {
    const { entregaId, pedidoId } = await asignada("pagado", "preparado", "entregado");
    expect(await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis })).toEqual({ ok: true });
    expect(await cambiarEntrega(db, { entregaId, a: "entregada", persona: luis })).toEqual({ ok: true });
    expect(await estadoDePedido(pedidoId)).toBe("entregado");
    const [stock] = await db.select().from(existencia).where(eq(existencia.productoId, e.accesorioId));
    expect(stock).toMatchObject({ cantidad: 8, reservada: 0 });
  });

  it("dos toques a la vez en Entregada descuentan una sola vez", async () => {
    const { entregaId } = await asignada("pagado", "preparado");
    await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis });
    const resultados = await Promise.all([1, 2].map(() => cambiarEntrega(db, { entregaId, a: "entregada", persona: luis })));
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const [stock] = await db.select().from(existencia).where(eq(existencia.productoId, e.accesorioId));
    expect(stock).toMatchObject({ cantidad: 8, reservada: 0 });
  });

  it("fallida exige motivo, no toca el pedido y se puede volver a asignar", async () => {
    const { entregaId, pedidoId } = await asignada("pagado", "preparado");
    await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis });
    expect(await cambiarEntrega(db, { entregaId, a: "fallida", motivo: "  ", persona: luis })).toEqual({ ok: false, motivo: "motivo_requerido" });
    expect(await cambiarEntrega(db, { entregaId, a: "fallida", motivo: "No había nadie", persona: luis })).toEqual({ ok: true });
    expect(await estadoDePedido(pedidoId)).toBe("preparado");
    expect(await asignarRepartidor(db, { entregaId, repartidorId: ana.id, persona: dueno })).toEqual({ ok: true });
  });

  it("otro repartidor no la ve ni la cambia, y el suyo no la puede cancelar", async () => {
    const { entregaId } = await asignada("pagado", "preparado");
    expect(await cambiarEntrega(db, { entregaId, a: "en_camino", persona: ana })).toEqual({ ok: false, motivo: "no_encontrado" });
    expect(await cambiarEntrega(db, { entregaId, a: "cancelada", persona: luis })).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(await cambiarEntrega(db, { entregaId, a: "entregada", persona: luis })).toEqual({ ok: false, motivo: "transicion_no_permitida" });
  });

  it("con el pedido cancelado no sale", async () => {
    const { entregaId } = await asignada("cancelado");
    expect(await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis })).toEqual({ ok: false, motivo: "pedido_cancelado" });
  });
});

describe("crear entregas y cambiar la dirección", () => {
  it("agrega la entrega a un pedido que no la tenía, una sola vez", async () => {
    const { pedidoId } = await pedidoNuevo(false);
    expect(await listarPedidosSinEntrega(db, "todas")).toEqual([expect.objectContaining({ id: pedidoId, estado: "reservado" })]);
    expect(await crearEntrega(db, { pedidoId, direccion: "  Colonia Escalón 5  ", persona: dueno })).toEqual({ ok: true });
    expect(await crearEntrega(db, { pedidoId, direccion: "Colonia Escalón 5", persona: dueno })).toEqual({ ok: false, motivo: "ya_tiene_entrega" });
    expect(await listarPedidosSinEntrega(db, "todas")).toEqual([]);
    const [creada] = await db.select().from(entrega).where(eq(entrega.pedidoId, pedidoId));
    expect(creada).toMatchObject({ estado: "pendiente", direccion: "Colonia Escalón 5", repartidorId: null });
    expect(creada?.tokenDeSeguimiento.length).toBeGreaterThanOrEqual(40);
    expect(creada?.referencia).toBeNull();
  });

  it("guarda la referencia aparte de la dirección y deja nula la que viene vacía", async () => {
    const con = await pedidoNuevo(false);
    expect(await crearEntrega(db, { pedidoId: con.pedidoId, direccion: "Calle 1", referencia: "  Portón negro  ", persona: dueno })).toEqual({ ok: true });
    const sin = await pedidoNuevo(false);
    expect(await crearEntrega(db, { pedidoId: sin.pedidoId, direccion: "Calle 2", referencia: "   ", persona: dueno })).toEqual({ ok: true });
    const [conReferencia] = await db.select().from(entrega).where(eq(entrega.pedidoId, con.pedidoId));
    const [sinReferencia] = await db.select().from(entrega).where(eq(entrega.pedidoId, sin.pedidoId));
    expect(conReferencia).toMatchObject({ direccion: "Calle 1", referencia: "Portón negro" });
    expect(sinReferencia).toMatchObject({ direccion: "Calle 2", referencia: null });
  });

  it("no agrega entrega a un pedido cancelado ni de otra sucursal", async () => {
    const { pedidoId } = await pedidoNuevo(false);
    const deNorte: PersonaDeEntregas = { id: e.usuarioId, rol: "sucursal", sucursalesIds: [e.norteId] };
    expect(await crearEntrega(db, { pedidoId, direccion: "Calle 1", persona: deNorte })).toEqual({ ok: false, motivo: "no_encontrado" });
    await avanzarPedido(pedidoId, "cancelado");
    expect(await crearEntrega(db, { pedidoId, direccion: "Calle 1", persona: dueno })).toEqual({ ok: false, motivo: "pedido_no_admite_entrega" });
  });

  it("cambia la dirección antes de salir, no en camino", async () => {
    const { entregaId, pedidoId } = await pedidoNuevo();
    expect(await cambiarDireccion(db, { entregaId, direccion: "Calle Nueva 3", persona: dueno })).toEqual({ ok: true });
    expect((await estadoDeEntrega(entregaId))?.direccion).toBe("Calle Nueva 3");
    expect(await cambiarDireccion(db, { entregaId, direccion: "Calle Nueva 4", referencia: "Casa azul", persona: dueno })).toEqual({ ok: true });
    expect(await estadoDeEntrega(entregaId)).toMatchObject({ direccion: "Calle Nueva 4", referencia: "Casa azul" });
    expect(await cambiarDireccion(db, { entregaId, direccion: "Calle Nueva 4", persona: dueno })).toEqual({ ok: true });
    expect((await estadoDeEntrega(entregaId))?.referencia).toBeNull();
    await asignarRepartidor(db, { entregaId, repartidorId: luis.id, persona: dueno });
    await avanzarPedido(pedidoId, "pagado", "preparado");
    await cambiarEntrega(db, { entregaId, a: "en_camino", persona: luis });
    expect(await cambiarDireccion(db, { entregaId, direccion: "Tarde", persona: dueno })).toEqual({ ok: false, motivo: "transicion_no_permitida" });
  });
});

describe("ver entregas", () => {
  it("cada quien ve lo suyo", async () => {
    const primera = await pedidoNuevo();
    await pedidoNuevo();
    await asignarRepartidor(db, { entregaId: primera.entregaId, repartidorId: luis.id, persona: dueno });
    const ahora = new Date();
    expect(await listarEntregas(db, { de: { sucursales: "todas" }, ahora })).toHaveLength(2);
    expect(await listarEntregas(db, { de: { sucursales: [e.norteId] }, ahora })).toEqual([]);
    expect(await listarEntregas(db, { de: { sucursales: [] }, ahora })).toEqual([]);
    const deLuis = await listarEntregas(db, { de: { repartidorId: luis.id }, ahora });
    expect(deLuis).toEqual([expect.objectContaining({ id: primera.entregaId, repartidor: "Luis Ramos", cliente: "Marta Ruiz", estado: "asignada", estadoDePedido: "reservado" })]);
    expect(await listarEntregas(db, { de: { repartidorId: ana.id }, ahora })).toEqual([]);
  });

  it("solo ofrece repartidores activos", async () => {
    await crearRepartidor("Sin Turno", false);
    expect((await listarRepartidores(db)).map((r) => r.nombre)).toEqual(["Ana Paz", "Luis Ramos"]);
  });

  it("el enlace de seguimiento muestra el estado sin datos del cliente", async () => {
    const { entregaId, token } = await pedidoNuevo();
    await asignarRepartidor(db, { entregaId, repartidorId: luis.id, persona: dueno });
    const visto = await seguimientoPorToken(db, token, new Date());
    expect(visto).toMatchObject({ estado: "asignada", repartidor: "Luis Ramos", sucursal: "Sucursal Centro" });
    expect(visto?.historial.map((h) => h.a)).toEqual(["pendiente", "asignada"]);
    expect(JSON.stringify(visto)).not.toMatch(/Marta|7000-0000|Pinos/);
    expect(await seguimientoPorToken(db, "token-que-no-existe-en-la-base", new Date())).toBeNull();
  });
});
