import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { existencia, pedido, reserva } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { crearPedidoDeSucursal, listarPedidosPermitidos, verPedido, cambiarEstadoDelPedido } = await import(
  "@/servidor/acciones/pedidos"
);
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  for (const sucursalId of [e.centroId, e.norteId]) {
    await registrarEntradaPorCantidad(db, {
      productoId: e.accesorioId,
      sucursalId,
      cantidad: cantidadPositiva(5),
      costoUnitarioCentavos: centavosNoNegativos(100),
    });
  }
});
afterAll(async () => {
  await conexion.end();
});

const horasAtras = (horas: number) => new Date(Date.now() - horas * 3_600_000);

function comoDueno() {
  sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
}

function comoSucursal(sucursalId: string) {
  sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [sucursalId] };
}

function entradaDePedido(sucursalId: string, cantidad = 2) {
  return {
    sucursalId,
    clienteNombre: "Cliente Uno",
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad }],
  };
}

async function crearComo(sucursalId: string) {
  const resultado = await crearPedidoDeSucursal(entradaDePedido(sucursalId));
  if (!resultado.ok) throw new Error(`no se creó: ${resultado.error}`);
  return resultado.datos;
}

describe("acciones de pedidos y roles", () => {
  it("sin sesión no se puede nada", async () => {
    expect(await crearPedidoDeSucursal(entradaDePedido(e.centroId))).toEqual({ ok: false, error: "sin_sesion" });
    expect(await listarPedidosPermitidos({})).toEqual({ ok: false, error: "sin_sesion" });
  });

  it("el repartidor no gestiona pedidos", async () => {
    sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [] };
    expect(await crearPedidoDeSucursal(entradaDePedido(e.centroId))).toEqual({ ok: false, error: "no_autorizado" });
    expect(await listarPedidosPermitidos({})).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("una sucursal crea pedidos en la suya, no en la ajena", async () => {
    comoSucursal(e.centroId);
    expect(await crearPedidoDeSucursal(entradaDePedido(e.norteId))).toEqual({ ok: false, error: "no_autorizado" });
    const creado = await crearPedidoDeSucursal(entradaDePedido(e.centroId));
    expect(creado.ok && creado.datos.codigo).toMatch(/^P-/);
  });

  it("el dueño crea en cualquier sucursal", async () => {
    comoDueno();
    expect((await crearPedidoDeSucursal(entradaDePedido(e.norteId))).ok).toBe(true);
  });

  it("rechaza entradas inválidas antes de tocar la base", async () => {
    comoDueno();
    const sinLineas = await crearPedidoDeSucursal({ ...entradaDePedido(e.centroId), lineas: [] });
    expect(!sinLineas.ok && sinLineas.error).toBe("entrada_invalida");
    const cantidadCero = await crearPedidoDeSucursal(entradaDePedido(e.centroId, 0));
    expect(!cantidadCero.ok && cantidadCero.error).toBe("entrada_invalida");
    const sinNombre = await crearPedidoDeSucursal({ ...entradaDePedido(e.centroId), clienteNombre: "  " });
    expect(!sinNombre.ok && sinNombre.error).toBe("entrada_invalida");
    const decimal = await crearPedidoDeSucursal(entradaDePedido(e.centroId, 1.5));
    expect(!decimal.ok && decimal.error).toBe("entrada_invalida");
    const sinPedidos = await listarPedidosPermitidos({});
    expect(sinPedidos.ok && sinPedidos.datos).toEqual([]);
  });

  it("sin stock devuelve el motivo y no deja pedido", async () => {
    comoDueno();
    expect(await crearPedidoDeSucursal(entradaDePedido(e.centroId, 6))).toEqual({
      ok: false,
      error: "rechazado",
      detalle: "sin_stock",
    });
    const lista = await listarPedidosPermitidos({});
    expect(lista.ok && lista.datos).toEqual([]);
  });

  it("cada sucursal lista y abre solo sus pedidos; el dueño ve todos", async () => {
    comoDueno();
    const delCentro = await crearComo(e.centroId);
    const delNorte = await crearComo(e.norteId);

    comoSucursal(e.centroId);
    const lista = await listarPedidosPermitidos({});
    expect(lista.ok && lista.datos.map((fila) => [fila.id, fila.total])).toEqual([[delCentro.pedidoId, 1000]]);
    expect((await verPedido({ pedidoId: delCentro.pedidoId })).ok).toBe(true);
    expect(await verPedido({ pedidoId: delNorte.pedidoId })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });

    comoDueno();
    const todos = await listarPedidosPermitidos({});
    expect(todos.ok && todos.datos).toHaveLength(2);
    const filtrados = await listarPedidosPermitidos({ estado: "pagado" });
    expect(filtrados.ok && filtrados.datos).toEqual([]);
  });

  it("cambiar el estado respeta el diagrama y el alcance", async () => {
    comoDueno();
    const delCentro = await crearComo(e.centroId);
    const delNorte = await crearComo(e.norteId);

    comoSucursal(e.centroId);
    expect(await cambiarEstadoDelPedido({ pedidoId: delCentro.pedidoId, a: "entregado" })).toEqual({
      ok: false,
      error: "rechazado",
      detalle: "transicion_no_permitida",
    });
    expect(await cambiarEstadoDelPedido({ pedidoId: delCentro.pedidoId, a: "volando" })).toEqual({
      ok: false,
      error: "rechazado",
      detalle: "transicion_no_permitida",
    });
    expect(await cambiarEstadoDelPedido({ pedidoId: delNorte.pedidoId, a: "pagado" })).toEqual({
      ok: false,
      error: "rechazado",
      detalle: "no_encontrado",
    });
    expect(await cambiarEstadoDelPedido({ pedidoId: delCentro.pedidoId, a: "pagado" })).toEqual({ ok: true, datos: { estado: "pagado" } });

    const detalle = await verPedido({ pedidoId: delCentro.pedidoId });
    expect(detalle.ok && detalle.datos.historial.map((cambio) => [cambio.de, cambio.a])).toEqual([
      [null, "reservado"],
      ["reservado", "pagado"],
    ]);
  });

  it("un pedido que pasó su plazo de pago no se puede pagar: vence primero y libera su stock", async () => {
    comoSucursal(e.centroId);
    const viejo = await crearComo(e.centroId);
    await db.update(pedido).set({ creadoEn: horasAtras(49) }).where(eq(pedido.id, viejo.pedidoId));

    expect(await cambiarEstadoDelPedido({ pedidoId: viejo.pedidoId, a: "pagado" })).toEqual({
      ok: false,
      error: "rechazado",
      detalle: "transicion_no_permitida",
    });

    const [fila] = await db.select().from(pedido).where(eq(pedido.id, viejo.pedidoId));
    expect(fila?.estado).toBe("cancelado");
    expect((await db.select().from(reserva)).map((r) => r.estado)).toEqual(["liberada"]);
    const [stockCentro] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect(stockCentro?.reservada).toBe(0);
  });

  it("la sucursal avanza un pedido suyo hasta entregado", async () => {
    comoSucursal(e.centroId);
    const { pedidoId } = await crearComo(e.centroId);
    for (const estado of ["pagado", "preparado", "entregado"]) {
      expect(await cambiarEstadoDelPedido({ pedidoId, a: estado })).toEqual({ ok: true, datos: { estado } });
    }
    const [fila] = await db.select().from(pedido).where(eq(pedido.id, pedidoId));
    expect(fila?.estado).toBe("entregado");
    const [stock] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect([stock?.cantidad, stock?.reservada]).toEqual([3, 0]);
  });

  it("cancelar libera el stock reservado sin bajar lo que hay en la sucursal", async () => {
    comoDueno();
    const { pedidoId } = await crearComo(e.centroId);
    const [reservado] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect([reservado?.cantidad, reservado?.reservada]).toEqual([5, 2]);
    await cambiarEstadoDelPedido({ pedidoId, a: "cancelado" });
    const [liberado] = await db.select().from(existencia).where(eq(existencia.sucursalId, e.centroId));
    expect([liberado?.cantidad, liberado?.reservada]).toEqual([5, 0]);
  });

  it("la sucursal cancela un pedido que todavía no se pagó y se libera su stock", async () => {
    comoSucursal(e.centroId);
    const { pedidoId } = await crearComo(e.centroId);
    expect(await cambiarEstadoDelPedido({ pedidoId, a: "cancelado" })).toEqual({ ok: true, datos: { estado: "cancelado" } });
    expect((await db.select().from(reserva)).map((r) => r.estado)).toEqual(["liberada"]);
  });

  it.each(["pagado", "preparado"])("la sucursal no cancela un pedido %s; solo el dueño", async (estado) => {
    comoSucursal(e.centroId);
    const { pedidoId } = await crearComo(e.centroId);
    for (const paso of ["pagado", "preparado"]) {
      await cambiarEstadoDelPedido({ pedidoId, a: paso });
      if (paso === estado) break;
    }

    expect(await cambiarEstadoDelPedido({ pedidoId, a: "cancelado" })).toEqual({
      ok: false,
      error: "rechazado",
      detalle: "sin_permiso",
    });
    const [fila] = await db.select().from(pedido).where(eq(pedido.id, pedidoId));
    expect(fila?.estado).toBe(estado);
    expect((await db.select().from(reserva)).map((r) => r.estado)).toEqual(["activa"]);

    comoDueno();
    expect(await cambiarEstadoDelPedido({ pedidoId, a: "cancelado", motivo: "El cliente se arrepintió" })).toEqual({ ok: true, datos: { estado: "cancelado" } });
    expect((await db.select().from(reserva)).map((r) => r.estado)).toEqual(["liberada"]);
  });

  it.each(["pagado", "preparado"])("cancelar un pedido %s sin motivo se rechaza y no cambia nada", async (estado) => {
    comoDueno();
    const { pedidoId } = await crearComo(e.centroId);
    for (const paso of ["pagado", "preparado"]) {
      await cambiarEstadoDelPedido({ pedidoId, a: paso });
      if (paso === estado) break;
    }
    for (const motivo of [undefined, "", "   "]) {
      expect(await cambiarEstadoDelPedido({ pedidoId, a: "cancelado", ...(motivo === undefined ? {} : { motivo }) })).toEqual({
        ok: false,
        error: "rechazado",
        detalle: "motivo_requerido",
      });
    }
    const [fila] = await db.select().from(pedido).where(eq(pedido.id, pedidoId));
    expect(fila?.estado).toBe(estado);
    expect((await db.select().from(reserva)).map((r) => r.estado)).toEqual(["activa"]);
  });

  it("el motivo de la cancelación queda en el historial con quien lo escribió", async () => {
    comoDueno();
    const { pedidoId } = await crearComo(e.centroId);
    await cambiarEstadoDelPedido({ pedidoId, a: "pagado" });
    await cambiarEstadoDelPedido({ pedidoId, a: "cancelado", motivo: "  Equipo con falla de fábrica  " });
    const detalle = await verPedido({ pedidoId });
    expect(detalle.ok && detalle.datos.historial.map((cambio) => [cambio.a, cambio.motivo])).toEqual([
      ["reservado", null],
      ["pagado", null],
      ["cancelado", "Equipo con falla de fábrica"],
    ]);
  });

  it("cancelar un pedido sin pagar no pide motivo, pero lo guarda si llega", async () => {
    comoSucursal(e.centroId);
    const sinMotivo = await crearComo(e.centroId);
    const conMotivo = await crearComo(e.centroId);
    expect((await cambiarEstadoDelPedido({ pedidoId: sinMotivo.pedidoId, a: "cancelado" })).ok).toBe(true);
    expect((await cambiarEstadoDelPedido({ pedidoId: conMotivo.pedidoId, a: "cancelado", motivo: "No contestó" })).ok).toBe(true);
    const a = await verPedido({ pedidoId: sinMotivo.pedidoId });
    const b = await verPedido({ pedidoId: conMotivo.pedidoId });
    expect(a.ok && a.datos.historial.at(-1)?.motivo).toBeNull();
    expect(b.ok && b.datos.historial.at(-1)?.motivo).toBe("No contestó");
  });

  it("un pedido que vence por plazo guarda el motivo Venció el plazo", async () => {
    comoSucursal(e.centroId);
    const viejo = await crearComo(e.centroId);
    await db.update(pedido).set({ creadoEn: horasAtras(49) }).where(eq(pedido.id, viejo.pedidoId));
    const detalle = await verPedido({ pedidoId: viejo.pedidoId });
    expect(detalle.ok && detalle.datos.vencido).toBe(true);
    expect(detalle.ok && detalle.datos.historial.at(-1)).toMatchObject({ a: "cancelado", autor: null, motivo: "Venció el plazo" });
  });

  it("el detalle y la lista dicen qué acciones ofrecer según quien mira", async () => {
    comoDueno();
    const { pedidoId } = await crearComo(e.centroId);
    await cambiarEstadoDelPedido({ pedidoId, a: "pagado" });

    const comoElDueno = await verPedido({ pedidoId });
    expect(comoElDueno.ok && comoElDueno.datos.acciones).toEqual([
      { a: "preparado", motivo: "sin" },
      { a: "cancelado", motivo: "obligatorio" },
    ]);

    comoSucursal(e.centroId);
    const comoLaSucursal = await verPedido({ pedidoId });
    expect(comoLaSucursal.ok && comoLaSucursal.datos.acciones).toEqual([{ a: "preparado", motivo: "sin" }]);
    const lista = await listarPedidosPermitidos({});
    expect(lista.ok && lista.datos.map((fila) => fila.acciones)).toEqual([[{ a: "preparado", motivo: "sin" }]]);
  });

  it("pagar y cancelar a la vez: la sucursal nunca cancela un pedido que ya quedó pagado", async () => {
    comoSucursal(e.centroId);
    for (let ronda = 0; ronda < 5; ronda += 1) {
      const creado = await crearPedidoDeSucursal(entradaDePedido(e.centroId, 1));
      if (!creado.ok) throw new Error(`no se creó: ${creado.error}`);
      const { pedidoId } = creado.datos;
      await Promise.all([
        cambiarEstadoDelPedido({ pedidoId, a: "pagado" }),
        cambiarEstadoDelPedido({ pedidoId, a: "cancelado" }),
      ]);
      const detalle = await verPedido({ pedidoId });
      const pasos = detalle.ok ? detalle.datos.historial.map((cambio) => `${cambio.de}>${cambio.a}`) : [];
      expect(pasos, `ronda ${ronda}`).not.toContain("pagado>cancelado");
    }
  });

  it("un pedido dentro del plazo sí se puede pagar", async () => {
    comoSucursal(e.centroId);
    const reciente = await crearComo(e.centroId);
    await db.update(pedido).set({ creadoEn: horasAtras(47) }).where(eq(pedido.id, reciente.pedidoId));
    expect(await cambiarEstadoDelPedido({ pedidoId: reciente.pedidoId, a: "pagado" })).toEqual({ ok: true, datos: { estado: "pagado" } });
  });
});
