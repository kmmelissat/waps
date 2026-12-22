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

const { clientesDelPanel, fichaDelCliente } = await import("@/servidor/acciones/clientes");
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
const comoRepartidor = () => {
  sesion.actual = { id: e.usuarioId, nombre: "R", rol: "repartidor", sucursalesIds: [e.centroId] };
};

async function nuevoPedido(datos: { sucursalId: string; nombre: string; telefono: string | null; unidades?: number; estado?: string; diasAtras?: number }): Promise<string> {
  const creado = await crearPedido(db, {
    sucursalId: datos.sucursalId,
    clienteNombre: datos.nombre,
    ...(datos.telefono === null ? {} : { clienteTelefono: datos.telefono }),
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(datos.unidades ?? 2) }],
    ahora: new Date(),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  await db
    .update(pedido)
    .set({ estado: datos.estado ?? "reservado", creadoEn: new Date(Date.now() - (datos.diasAtras ?? 0) * 86_400_000) })
    .where(eq(pedido.id, creado.pedidoId));
  return creado.pedidoId;
}

async function claveDe(nombre: string): Promise<string> {
  const lista = await clientesDelPanel({});
  if (!lista.ok) throw new Error(lista.error);
  const cliente = lista.datos.clientes.find((c) => c.nombre === nombre);
  if (cliente === undefined) throw new Error(`No hay cliente ${nombre}`);
  return cliente.clave;
}

describe("quién entra", () => {
  it("sin sesión no hay acceso", async () => {
    expect(await clientesDelPanel({})).toEqual({ ok: false, error: "sin_sesion" });
    expect(await fichaDelCliente({ clave: "t70000101" })).toEqual({ ok: false, error: "sin_sesion" });
  });

  it("el repartidor no ve clientes", async () => {
    comoRepartidor();
    expect(await clientesDelPanel({})).toEqual({ ok: false, error: "no_autorizado" });
    expect(await fichaDelCliente({ clave: "t70000101" })).toEqual({ ok: false, error: "no_autorizado" });
  });

  it("una clave inventada se rechaza", async () => {
    comoDueno();
    const respuesta = await fichaDelCliente({ clave: "no válida/../" });
    expect(respuesta).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});

describe("lista de clientes", () => {
  it("junta los pedidos del mismo teléfono y suma solo lo pagado", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado" });
    await nuevoPedido({ sucursalId: e.norteId, nombre: "Ana López", telefono: "7000 0101", estado: "entregado", unidades: 4 });
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101" });
    comoDueno();
    const lista = await clientesDelPanel({});
    expect(lista.ok).toBe(true);
    if (!lista.ok) return;
    expect(lista.datos.clientes).toHaveLength(1);
    expect(lista.datos.clientes[0]).toMatchObject({ nombre: "Ana López", totalComprado: "$30.00", compras: 2, pendientes: 2 });
  });

  it("muestra la última compra y deja en blanco al que nunca pagó", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado", diasAtras: 3 });
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Beto Ruiz", telefono: "7111-2222" });
    comoDueno();
    const lista = await clientesDelPanel({});
    if (!lista.ok) throw new Error(lista.error);
    const ana = lista.datos.clientes.find((c) => c.nombre === "Ana López");
    const beto = lista.datos.clientes.find((c) => c.nombre === "Beto Ruiz");
    expect(ana?.ultimaCompra).not.toBeNull();
    expect(beto?.ultimaCompra).toBeNull();
    expect(beto?.totalComprado).toBe("$0.00");
  });

  it("busca por nombre y por teléfono", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "María Pérez", telefono: "7000-0101" });
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Beto Ruiz", telefono: "7111-2222" });
    comoDueno();
    const porNombre = await clientesDelPanel({ busqueda: "maria" });
    const porTelefono = await clientesDelPanel({ busqueda: "7111" });
    expect(porNombre.ok && porNombre.datos.clientes.map((c) => c.nombre)).toEqual(["María Pérez"]);
    expect(porTelefono.ok && porTelefono.datos.clientes.map((c) => c.nombre)).toEqual(["Beto Ruiz"]);
  });

  it("la sucursal solo ve a quienes compraron en la suya y solo cuenta lo suyo", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado" });
    await nuevoPedido({ sucursalId: e.norteId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado", unidades: 10 });
    await nuevoPedido({ sucursalId: e.norteId, nombre: "Beto Ruiz", telefono: "7111-2222", estado: "pagado" });
    comoSucursal(e.centroId);
    const lista = await clientesDelPanel({});
    if (!lista.ok) throw new Error(lista.error);
    expect(lista.datos.clientes.map((c) => c.nombre)).toEqual(["Ana López"]);
    expect(lista.datos.clientes[0]).toMatchObject({ totalComprado: "$10.00", compras: 1 });
  });

  it("una sucursal sin asignar no ve clientes", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101" });
    sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [] };
    const lista = await clientesDelPanel({});
    expect(lista.ok && lista.datos.clientes).toEqual([]);
  });

  it("no cuenta como pendiente un pedido sin pagar que ya venció", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101", diasAtras: 10 });
    comoDueno();
    const lista = await clientesDelPanel({});
    if (!lista.ok) throw new Error(lista.error);
    expect(lista.datos.clientes[0]).toMatchObject({ pendientes: 0, totalComprado: "$0.00" });
  });
});

describe("ficha del cliente", () => {
  it("trae el historial con productos, sucursal y estado", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado", diasAtras: 2 });
    await nuevoPedido({ sucursalId: e.norteId, nombre: "Ana López", telefono: "7000-0101", estado: "entregado" });
    comoDueno();
    const ficha = await fichaDelCliente({ clave: await claveDe("Ana López") });
    if (!ficha.ok) throw new Error(ficha.error);
    expect(ficha.datos).toMatchObject({ nombre: "Ana López", telefono: "7000-0101", totalComprado: "$20.00", compras: 2 });
    expect(ficha.datos.pedidos).toHaveLength(2);
    expect(ficha.datos.pedidos[0]).toMatchObject({ sucursal: "Sucursal Norte", etiqueta: "Entregado", productos: "2 × Cable USB-C" });
  });

  it("la sucursal ve solo los pedidos de la suya en la ficha", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado" });
    await nuevoPedido({ sucursalId: e.norteId, nombre: "Ana López", telefono: "7000-0101", estado: "pagado" });
    comoDueno();
    const clave = await claveDe("Ana López");
    comoSucursal(e.centroId);
    const ficha = await fichaDelCliente({ clave });
    if (!ficha.ok) throw new Error(ficha.error);
    expect(ficha.datos.pedidos.map((p) => p.sucursal)).toEqual(["Sucursal Centro"]);
  });

  it("la sucursal no puede abrir a un cliente que solo compró en otra", async () => {
    await nuevoPedido({ sucursalId: e.norteId, nombre: "Beto Ruiz", telefono: "7111-2222" });
    comoDueno();
    const clave = await claveDe("Beto Ruiz");
    comoSucursal(e.centroId);
    expect(await fichaDelCliente({ clave })).toMatchObject({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });

  it("sin número del comercio no hay botón de WhatsApp, y sin teléfono tampoco", async () => {
    await nuevoPedido({ sucursalId: e.centroId, nombre: "Ana López", telefono: null });
    comoDueno();
    const ficha = await fichaDelCliente({ clave: await claveDe("Ana López") });
    if (!ficha.ok) throw new Error(ficha.error);
    expect(ficha.datos.whatsapp).toBeNull();
    expect(ficha.datos.telefono).toBeNull();
  });
});
