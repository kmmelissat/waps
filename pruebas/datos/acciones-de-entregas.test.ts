import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { entrega, usuario } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { agregarEntrega, asignarRepartidorDeEntrega, cambiarDireccionDeEntrega, cambiarEstadoDeLaEntrega, entregasDelPanel, seguimientoDeEntrega } = await import("@/servidor/acciones/entregas");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
let repartidorId: string;
let pedidoId: string;

const token = "token-de-seguimiento-de-prueba-0001";

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  const [repartidor] = await db.insert(usuario).values({ nombre: "Luis Ramos", correo: "luis@ejemplo.test", claveHash: "x", rol: "repartidor" }).returning({ id: usuario.id });
  repartidorId = repartidor?.id ?? "";
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(5), costoUnitarioCentavos: centavosNoNegativos(100) });
  const creado = await crearPedido(db, {
    sucursalId: e.centroId,
    clienteNombre: "Marta Ruiz",
    clienteTelefono: "7000-0000",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(1) }],
    ahora: new Date(),
    entrega: { direccion: "Calle Los Pinos 12", token },
  });
  if (!creado.ok) throw new Error(creado.motivo);
  pedidoId = creado.pedidoId;
});
afterAll(async () => {
  await conexion.end();
});

const comoDueno = () => (sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] });
const comoRepartidor = () => (sesion.actual = { id: repartidorId, nombre: "Luis Ramos", rol: "repartidor", sucursalesIds: [] });
const idDeEntrega = async () => (await db.select({ id: entrega.id }).from(entrega).where(eq(entrega.pedidoId, pedidoId)))[0]?.id ?? "";

describe("entregas del panel", () => {
  it("sin sesión no se ve ni se cambia nada", async () => {
    const sinSesion = { ok: false, error: "sin_sesion" };
    expect(await entregasDelPanel({})).toEqual(sinSesion);
    expect(await asignarRepartidorDeEntrega({ entregaId: await idDeEntrega(), repartidorId })).toEqual(sinSesion);
  });

  it("un repartidor no asigna, no agrega ni cambia direcciones", async () => {
    comoRepartidor();
    const noAutorizado = { ok: false, error: "no_autorizado" };
    const entregaId = await idDeEntrega();
    expect(await asignarRepartidorDeEntrega({ entregaId, repartidorId })).toEqual(noAutorizado);
    expect(await agregarEntrega({ pedidoId, direccion: "Calle 1 número 2" })).toEqual(noAutorizado);
    expect(await cambiarDireccionDeEntrega({ entregaId, direccion: "Calle 1 número 2" })).toEqual(noAutorizado);
  });

  it("el dueño ve la entrega con repartidores, dirección y enlace", async () => {
    comoDueno();
    const resultado = await entregasDelPanel({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.repartidores).toEqual([{ id: repartidorId, nombre: "Luis Ramos" }]);
    expect(resultado.datos.entregas).toEqual([
      expect.objectContaining({ cliente: "Marta Ruiz", direccion: "Calle Los Pinos 12", etiqueta: "Sin asignar", enlace: `/entregas/seguimiento/${token}`, sePuedeAsignar: true }),
    ]);
  });

  it("el repartidor solo ve lo asignado a él, sin enlace ni lista de repartidores", async () => {
    comoRepartidor();
    const vacio = await entregasDelPanel({});
    expect(vacio.ok && vacio.datos.entregas).toEqual([]);
    comoDueno();
    expect(await asignarRepartidorDeEntrega({ entregaId: await idDeEntrega(), repartidorId })).toEqual({ ok: true, datos: null });
    comoRepartidor();
    const resultado = await entregasDelPanel({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.repartidores).toEqual([]);
    expect(resultado.datos.pedidosSinEntrega).toEqual([]);
    expect(resultado.datos.entregas).toEqual([expect.objectContaining({ enlace: null, sePuedeAsignar: false, aviso: "El pedido todavía no está preparado", acciones: [] })]);
  });

  it("una entrega terminada no conserva teléfono ni dirección para el repartidor", async () => {
    comoDueno();
    const entregaId = await idDeEntrega();
    await asignarRepartidorDeEntrega({ entregaId, repartidorId });
    expect(await cambiarEstadoDeLaEntrega({ entregaId, a: "cancelada" })).toEqual({ ok: true, datos: { estado: "cancelada" } });
    comoRepartidor();
    const resultado = await entregasDelPanel({ vista: "terminadas" });
    expect(resultado.ok && resultado.datos.entregas).toEqual([expect.objectContaining({ telefono: null, direccion: null })]);
  });

  it("devuelve el motivo del rechazo y rechaza una dirección corta", async () => {
    comoDueno();
    const entregaId = await idDeEntrega();
    expect(await cambiarEstadoDeLaEntrega({ entregaId, a: "entregada" })).toEqual({ ok: false, error: "rechazado", detalle: "transicion_no_permitida" });
    expect(await cambiarDireccionDeEntrega({ entregaId, direccion: " a " })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});

describe("seguimiento público de la entrega", () => {
  it("se ve sin sesión, con etiquetas para el cliente y sin sus datos", async () => {
    comoDueno();
    await asignarRepartidorDeEntrega({ entregaId: await idDeEntrega(), repartidorId });
    sesion.actual = null;
    const resultado = await seguimientoDeEntrega({ token });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos).toMatchObject({ etiqueta: "Repartidor asignado", repartidor: "Luis", terminada: false });
    expect(JSON.stringify(resultado.datos)).not.toMatch(/Marta|7000-0000|Pinos|Ramos/);
  });

  it("un token desconocido responde que no existe", async () => {
    expect(await seguimientoDeEntrega({ token: "x".repeat(43) })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });
});
