import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { pedido } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { pedidosDelPanel, detalleDelPedido, sucursalesDelPanel, resumenDelPanel } = await import("@/servidor/acciones/panel");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  for (const sucursalId of [e.centroId, e.norteId]) {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId, cantidad: cantidadPositiva(100), costoUnitarioCentavos: centavosNoNegativos(100) });
  }
});
afterAll(async () => {
  await conexion.end();
});

const comoDueno = () => {
  sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
};
const comoSucursal = (sucursalId: string) => {
  sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [sucursalId] };
};

async function nuevoPedido(sucursalId: string, horasAtras = 0): Promise<string> {
  const creado = await crearPedido(db, {
    sucursalId,
    clienteNombre: "Ana López",
    clienteTelefono: "7000-0101",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(2) }],
    ahora: new Date(),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  if (horasAtras > 0) await db.update(pedido).set({ creadoEn: new Date(Date.now() - horasAtras * 3_600_000) }).where(eq(pedido.id, creado.pedidoId));
  return creado.pedidoId;
}

describe("pedidos del panel", () => {
  it("sin sesión no entra y el repartidor tampoco", async () => {
    expect(await pedidosDelPanel({})).toEqual({ ok: false, error: "sin_sesion" });
    sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [] };
    expect(await pedidosDelPanel({})).toEqual({ ok: false, error: "no_autorizado" });
    expect(await detalleDelPedido({ pedidoId: await nuevoPedido(e.centroId) })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("el dueño ve los pedidos de todas las sucursales, con el total y los productos ya escritos", async () => {
    await nuevoPedido(e.centroId);
    await nuevoPedido(e.norteId);
    comoDueno();
    const lista = await pedidosDelPanel({});
    expect(lista.ok && lista.datos.pedidos.map((p) => p.sucursal).sort()).toEqual(["Sucursal Centro", "Sucursal Norte"]);
    expect(lista.ok && lista.datos.pedidos[0]).toMatchObject({ cliente: "Ana López", total: "$10.00", productos: "2 × Cable USB-C", estado: "reservado", etiqueta: "Reservado" });
    expect(lista.ok && lista.datos.pedidos[0]?.plazo).toMatch(/^Vence en \d+ h$/);
  });

  it("busca por cliente o por código y la búsqueda respeta la sucursal", async () => {
    comoDueno();
    const id = await nuevoPedido(e.centroId);
    const porCliente = await pedidosDelPanel({ busqueda: "ana" });
    expect(porCliente.ok && porCliente.datos.pedidos.map((p) => p.id)).toContain(id);
    const codigo = porCliente.ok ? porCliente.datos.pedidos.find((p) => p.id === id)?.codigo : undefined;
    const porCodigo = await pedidosDelPanel({ busqueda: codigo ?? "x" });
    expect(porCodigo.ok && porCodigo.datos.pedidos.map((p) => p.id)).toEqual([id]);
    expect(await pedidosDelPanel({ busqueda: "nadie así" })).toMatchObject({ ok: true, datos: { pedidos: [] } });
    comoSucursal(e.norteId);
    const ajena = await pedidosDelPanel({ busqueda: codigo ?? "x" });
    expect(ajena.ok && ajena.datos.pedidos.map((p) => p.id)).not.toContain(id);
  });

  it("una cuenta de sucursal ve solo lo suyo, aunque pida otra sucursal", async () => {
    const delCentro = await nuevoPedido(e.centroId);
    await nuevoPedido(e.norteId);
    comoSucursal(e.centroId);
    const lista = await pedidosDelPanel({});
    expect(lista.ok && lista.datos.pedidos.map((p) => p.id)).toEqual([delCentro]);
    expect(await pedidosDelPanel({ sucursalId: e.norteId })).toMatchObject({ ok: true, datos: { pedidos: [] } });
  });

  it("pagina de 20 en 20 y entrega el punto de partida de la siguiente parte", async () => {
    for (let i = 0; i < 25; i += 1) await nuevoPedido(e.centroId);
    comoDueno();
    const primera = await pedidosDelPanel({});
    expect(primera.ok && primera.datos.pedidos).toHaveLength(20);
    const siguiente = primera.ok ? primera.datos.siguiente : null;
    expect(siguiente).not.toBeNull();
    const segunda = await pedidosDelPanel({ despuesDe: siguiente });
    expect(segunda.ok && segunda.datos.pedidos).toHaveLength(5);
    expect(segunda.ok && segunda.datos.siguiente).toBeNull();
    const ids = [...(primera.ok ? primera.datos.pedidos : []), ...(segunda.ok ? segunda.datos.pedidos : [])].map((p) => p.id);
    expect(new Set(ids).size).toBe(25);
  });

  it("un vencido sale en cancelados con la insignia Vencido y el tiempo desde que venció", async () => {
    await nuevoPedido(e.centroId, 50);
    comoDueno();
    const lista = await pedidosDelPanel({ estado: "cancelado" });
    expect(lista.ok && lista.datos.pedidos[0]).toMatchObject({ estado: "vencido", etiqueta: "Vencido", plazo: "Venció hace 2 h" });
  });

  it("rechaza un punto de partida que no sea uno entregado por el servidor", async () => {
    comoDueno();
    expect(await pedidosDelPanel({ despuesDe: "x'; drop table pedido; --" })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});

describe("detalle del pedido para el panel", () => {
  it("muestra líneas, total, cliente, sucursal e historial con su autor", async () => {
    const id = await nuevoPedido(e.centroId);
    comoDueno();
    const detalle = await detalleDelPedido({ pedidoId: id });
    expect(detalle.ok && detalle.datos).toMatchObject({
      estado: "reservado",
      cliente: "Ana López",
      telefono: "7000-0101",
      sucursal: { nombre: "Sucursal Centro" },
      total: "$10.00",
      lineas: [{ producto: "Cable USB-C", sku: "ACC-1", cantidad: 2, precioUnitario: "$5.00", subtotal: "$10.00" }],
      historial: [{ etiqueta: "Reservado", autor: "Prueba" }],
    });
  });

  it("un vencido dice que venció, quién lo canceló (Sistema) y que las unidades volvieron", async () => {
    const id = await nuevoPedido(e.centroId, 50);
    comoDueno();
    const detalle = await detalleDelPedido({ pedidoId: id });
    expect(detalle.ok && detalle.datos).toMatchObject({ estado: "vencido", etiqueta: "Vencido", plazo: null });
    expect(detalle.ok && detalle.datos.avisoDeVencido).toMatch(/^Venció el \d+ [a-z]+ \d{2}:\d{2}\. Las unidades volvieron al inventario\./);
    expect(detalle.ok && detalle.datos.historial.map((c) => [c.etiqueta, c.autor])).toEqual([
      ["Reservado", "Prueba"],
      ["Vencido", "Sistema"],
    ]);
  });

  it("un pedido de otra sucursal, uno que no existe y un id mal escrito dan el mismo rechazo o entrada inválida", async () => {
    const ajeno = await nuevoPedido(e.norteId);
    comoSucursal(e.centroId);
    const deOtra = await detalleDelPedido({ pedidoId: ajeno });
    const inexistente = await detalleDelPedido({ pedidoId: "00000000-0000-4000-8000-000000000000" });
    expect(deOtra).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    expect(inexistente).toEqual(deOtra);
    expect(await detalleDelPedido({ pedidoId: "no-es-un-id" })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});

describe("resumen del panel", () => {
  it("valora el inventario a costo, cuenta lo por pagar y avisa de la comparación por días", async () => {
    comoDueno();
    const sinPedidos = await resumenDelPanel({});
    expect(sinPedidos.ok && sinPedidos.datos.valorEnInventario).toBe("$200");
    expect(sinPedidos.ok && sinPedidos.datos.ventas.periodoComparado).toMatch(/^1–\d+ /);
    await nuevoPedido(e.centroId);
    const conPedido = await resumenDelPanel({});
    expect(conPedido.ok && conPedido.datos.valorEnInventario).toBe("$200");
    expect(conPedido.ok && conPedido.datos.hoy.porPagar).toBe(1);
    expect(conPedido.ok && conPedido.datos.hoy.porVencer).toEqual([]);
  });

  it("lista las reservas que vencen pronto", async () => {
    comoDueno();
    const id = await nuevoPedido(e.centroId, 40);
    const resumen = await resumenDelPanel({});
    expect(resumen.ok && resumen.datos.hoy.porVencer.map((r) => r.id)).toEqual([id]);
    expect(resumen.ok && resumen.datos.hoy.porVencer[0]?.plazo).toMatch(/^Vence en \d+ h$/);
  });
});

describe("sucursales del panel", () => {
  it("el dueño ve todas y una sucursal solo las suyas", async () => {
    comoDueno();
    const todas = await sucursalesDelPanel({});
    expect(todas.ok && todas.datos.map((s) => s.nombre)).toEqual(["Sucursal Centro", "Sucursal Norte"]);
    comoSucursal(e.norteId);
    const suyas = await sucursalesDelPanel({});
    expect(suyas.ok && suyas.datos.map((s) => s.nombre)).toEqual(["Sucursal Norte"]);
  });
});
