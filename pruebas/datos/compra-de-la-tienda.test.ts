import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio, entrega, existencia, pedido, pedidoLinea, producto, transicionDeEstado, unidad } from "@/datos/esquema";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(null) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { crearPedidoDeLaTienda, pedidoDeLaTienda, pagarPedidoDeLaTienda, cancelarPedidoDeLaTienda } = await import("@/servidor/acciones/compra");
const { reiniciarLimites } = await import("@/servidor/limites");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

async function stock(productoId: string, sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), costoUnitarioCentavos: centavosNoNegativos(100) });
}

async function unidadEn(sucursalId: string) {
  const resultado = await registrarEntradaDeUnidad(db, {
    productoId: e.equipoId,
    sucursalId,
    identificador: identificadorUnico(),
    condicion: "nuevo",
    costoCentavos: centavosNoNegativos(10_000),
  });
  if (!resultado.ok) throw new Error("no se registró la unidad");
  return resultado.unidadId;
}

async function guardarConfiguracion(pagosSimulados: boolean) {
  await db.delete(comercio);
  const configuracion = { ...configuracionTiendaCelulares, pagos: { simulados: pagosSimulados } };
  await db.insert(comercio).values({ nombre: configuracion.nombre, moneda: configuracion.moneda, localidad: configuracion.localidad, zonaHoraria: configuracion.zonaHoraria, configuracion });
}

async function reservadas(productoId: string, sucursalId: string): Promise<number> {
  const [fila] = await db.select({ reservada: existencia.reservada }).from(existencia).where(and(eq(existencia.productoId, productoId), eq(existencia.sucursalId, sucursalId)));
  return fila?.reservada ?? 0;
}

function entrada(sobre: Record<string, unknown> = {}) {
  return {
    clave: randomUUID(),
    lineas: [{ productoId: e.accesorioId, cantidad: 2 }],
    modalidad: "recoger",
    sucursalId: e.centroId,
    nombre: "Ana López",
    telefono: "7744-9291",
    ...sobre,
  };
}

async function crear(sobre: Record<string, unknown> = {}) {
  const resultado = await crearPedidoDeLaTienda(entrada(sobre));
  if (!resultado.ok) throw new Error(`no se creó: ${resultado.error} ${resultado.detalle ?? ""}`);
  return resultado.datos;
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  reiniciarLimites();
  await stock(e.accesorioId, e.centroId, 5);
});
afterAll(async () => {
  await conexion.end();
});

describe("crear un pedido desde la tienda", () => {
  it("reserva el stock, usa el precio del servidor y no pide sesión", async () => {
    const creado = await crear();
    expect(creado.codigo).toMatch(/^P-/);
    expect(creado.token.length).toBeGreaterThanOrEqual(40);
    const [fila] = await db.select().from(pedido).where(eq(pedido.codigo, creado.codigo));
    expect(fila).toMatchObject({ estado: "reservado", clienteNombre: "Ana López", clienteTelefono: "7744-9291", sucursalId: e.centroId, creadoPorId: null, tokenDeSeguimiento: creado.token });
    const lineas = await db.select().from(pedidoLinea).where(eq(pedidoLinea.pedidoId, fila?.id ?? ""));
    expect(lineas.map((l) => [l.cantidad, l.precioCentavos])).toEqual([[2, 500]]);
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(2);
  });

  it("un equipo recibe una unidad de la sucursal elegida y la respuesta no dice cuál", async () => {
    const asignada = await unidadEn(e.norteId);
    const creado = await crearPedidoDeLaTienda(entrada({ lineas: [{ productoId: e.equipoId, cantidad: 1 }], sucursalId: e.norteId }));
    expect(creado.ok).toBe(true);
    expect(JSON.stringify(creado)).not.toMatch(/identificador|imei|unidad/i);
    const [linea] = await db.select().from(pedidoLinea);
    expect(linea?.unidadId).toBe(asignada);
    const [fila] = await db.select({ estado: unidad.estado }).from(unidad).where(eq(unidad.id, asignada));
    expect(fila?.estado).toBe("reservada");
  });

  it("repetir la misma clave no crea otro pedido ni reserva dos veces", async () => {
    const clave = randomUUID();
    const primero = await crear({ clave });
    const segundo = await crear({ clave });
    expect(segundo).toEqual(primero);
    expect(await db.select().from(pedido)).toHaveLength(1);
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(2);
  });

  it("cinco envíos a la vez con la misma clave dejan un solo pedido", async () => {
    const clave = randomUUID();
    const resultados = await Promise.all(Array.from({ length: 5 }, () => crearPedidoDeLaTienda(entrada({ clave }))));
    expect(resultados.every((r) => r.ok)).toBe(true);
    expect(new Set(resultados.map((r) => (r.ok ? r.datos.codigo : ""))).size).toBe(1);
    expect(await db.select().from(pedido)).toHaveLength(1);
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(2);
  });

  it("dos clientes por la última unidad: uno se la lleva y el otro recibe un rechazo", async () => {
    await unidadEn(e.centroId);
    const pedir = () => crearPedidoDeLaTienda(entrada({ lineas: [{ productoId: e.equipoId, cantidad: 1 }] }));
    const [uno, otro] = await Promise.all([pedir(), pedir()]);
    expect([uno.ok, otro.ok].filter(Boolean)).toHaveLength(1);
    const perdedor = uno.ok ? otro : uno;
    expect(!perdedor.ok && perdedor.error).toBe("rechazado");
    expect(await db.select().from(pedido)).toHaveLength(1);
  });

  it("rechaza una sucursal que no tiene todo, o ninguna sucursal para recoger", async () => {
    const sinTodo = await crearPedidoDeLaTienda(entrada({ sucursalId: e.norteId }));
    expect(sinTodo).toEqual({ ok: false, error: "rechazado", detalle: "sucursal_invalida" });
    const sinElegir = await crearPedidoDeLaTienda(entrada({ sucursalId: undefined }));
    expect(sinElegir).toEqual({ ok: false, error: "rechazado", detalle: "sucursal_invalida" });
    expect(await db.select().from(pedido)).toHaveLength(0);
  });

  it("rechaza lo que ya no hay y los productos que no están a la venta", async () => {
    expect(await crearPedidoDeLaTienda(entrada({ lineas: [{ productoId: e.accesorioId, cantidad: 9 }] }))).toEqual({ ok: false, error: "rechazado", detalle: "carrito_invalido" });
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.accesorioId));
    expect(await crearPedidoDeLaTienda(entrada())).toEqual({ ok: false, error: "rechazado", detalle: "carrito_invalido" });
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(0);
  });

  it("entrega local: elige una sucursal que tenga todo y guarda la dirección y la referencia", async () => {
    await db.delete(existencia);
    await stock(e.accesorioId, e.norteId, 5);
    const creado = await crear({ modalidad: "entrega", sucursalId: undefined, direccion: "Calle Los Pinos 12, Santa Tecla", referencia: "Portón negro" });
    const [fila] = await db.select().from(pedido).where(eq(pedido.codigo, creado.codigo));
    expect(fila?.sucursalId).toBe(e.norteId);
    const [paquete] = await db.select().from(entrega).where(eq(entrega.pedidoId, fila?.id ?? ""));
    expect(paquete).toMatchObject({ estado: "pendiente", repartidorId: null });
    expect(paquete?.direccion).toBe("Calle Los Pinos 12, Santa Tecla");
    expect(paquete?.referencia).toBe("Portón negro");
    expect(paquete?.tokenDeSeguimiento).not.toBe(creado.token);
    const historial = await db.select().from(transicionDeEstado).where(and(eq(transicionDeEstado.entidad, "entrega"), eq(transicionDeEstado.entidadId, paquete?.id ?? "")));
    expect(historial.map((h) => [h.de, h.a])).toEqual([[null, "pendiente"]]);
  });

  it("entrega local con varias sucursales posibles toma la primera por nombre", async () => {
    await stock(e.accesorioId, e.norteId, 5);
    const creado = await crear({ modalidad: "entrega", sucursalId: undefined, direccion: "Calle Los Pinos 12" });
    const [fila] = await db.select().from(pedido).where(eq(pedido.codigo, creado.codigo));
    expect(fila?.sucursalId).toBe(e.centroId);
  });

  it("recoger no crea entrega", async () => {
    await crear();
    expect(await db.select().from(entrega)).toHaveLength(0);
  });

  it("datos mal escritos se rechazan sin reservar nada", async () => {
    expect(await crearPedidoDeLaTienda(entrada({ telefono: "1" }))).toEqual({ ok: false, error: "rechazado", detalle: "datos_invalidos" });
    expect(await crearPedidoDeLaTienda(entrada({ modalidad: "entrega", sucursalId: undefined }))).toEqual({ ok: false, error: "rechazado", detalle: "datos_invalidos" });
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(0);
    expect(await db.select().from(pedido)).toHaveLength(0);
  });

  it("rechaza entradas con forma inválida", async () => {
    expect((await crearPedidoDeLaTienda({ ...entrada(), clave: "x" })).ok).toBe(false);
    expect((await crearPedidoDeLaTienda({ ...entrada(), lineas: [] })).ok).toBe(false);
    expect((await crearPedidoDeLaTienda({ ...entrada(), modalidad: "volando" })).ok).toBe(false);
  });

  it("corta al cliente que insiste demasiado", async () => {
    for (let i = 0; i < 20; i += 1) {
      await crearPedidoDeLaTienda(entrada({ telefono: "1" }));
    }
    expect(await crearPedidoDeLaTienda(entrada())).toEqual({ ok: false, error: "rechazado", detalle: "demasiados_intentos" });
    reiniciarLimites();
    expect((await crearPedidoDeLaTienda(entrada())).ok).toBe(true);
  });
});

describe("pagar y cancelar desde la tienda", () => {
  it("pagar con el token pasa el pedido a pagado y no consume el stock todavía", async () => {
    await guardarConfiguracion(true);
    const creado = await crear();
    expect(await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token })).toEqual({ ok: true, datos: { estado: "pagado" } });
    const [fila] = await db.select().from(pedido).where(eq(pedido.codigo, creado.codigo));
    expect(fila?.estado).toBe("pagado");
    const historial = await db.select().from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, fila?.id ?? ""));
    expect(historial.map((h) => [h.a, h.usuarioId])).toEqual([["reservado", null], ["pagado", null]]);
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(2);
  });

  it("pagar dos veces es lo mismo que pagar una", async () => {
    await guardarConfiguracion(true);
    const creado = await crear();
    await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token })).toEqual({ ok: true, datos: { estado: "pagado" } });
  });

  it("con otro token, otro código o sin token responde lo mismo: no encontrado", async () => {
    await guardarConfiguracion(true);
    const creado = await crear();
    const otro = await crear({ clave: randomUUID() });
    const noEncontrado = { ok: false, error: "rechazado", detalle: "no_encontrado" };
    expect(await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: otro.token })).toEqual(noEncontrado);
    expect(await pagarPedidoDeLaTienda({ codigo: "P-NOEXISTE", token: creado.token })).toEqual(noEncontrado);
    expect(await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: "x".repeat(43) })).toEqual(noEncontrado);
    expect((await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: "" })).ok).toBe(false);
    expect(await cancelarPedidoDeLaTienda({ codigo: creado.codigo, token: otro.token })).toEqual(noEncontrado);
    expect(await pedidoDeLaTienda({ codigo: creado.codigo, token: otro.token })).toEqual(noEncontrado);
  });

  it("sin pagos simulados activos en la configuración no se puede pagar", async () => {
    await guardarConfiguracion(false);
    const creado = await crear();
    expect(await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token })).toEqual({ ok: false, error: "rechazado", detalle: "pago_no_disponible" });
    const [fila] = await db.select().from(pedido).where(eq(pedido.codigo, creado.codigo));
    expect(fila?.estado).toBe("reservado");
  });

  it("un pedido cuyo plazo ya pasó no se puede pagar y libera el stock", async () => {
    await guardarConfiguracion(true);
    const creado = await crear();
    await db.update(pedido).set({ creadoEn: new Date(Date.now() - 49 * 3_600_000) });
    expect(await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token })).toEqual({ ok: false, error: "rechazado", detalle: "no_se_puede_pagar" });
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(0);
  });

  it("cancelar libera el stock y queda anotado como cancelado por el cliente, no como vencido", async () => {
    const creado = await crear();
    expect(await cancelarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token })).toEqual({ ok: true, datos: { estado: "cancelado" } });
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(0);
    const [fila] = await db.select().from(pedido).where(eq(pedido.codigo, creado.codigo));
    const historial = await db.select().from(transicionDeEstado).where(and(eq(transicionDeEstado.entidadId, fila?.id ?? ""), eq(transicionDeEstado.a, "cancelado")));
    expect(historial[0]).toMatchObject({ usuarioId: null, motivo: "Cancelado por el cliente" });
    const vista = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(vista.ok && vista.datos).toMatchObject({ estado: "cancelado", vencido: false });
  });

  it("un pedido ya pagado no se puede cancelar desde la tienda", async () => {
    await guardarConfiguracion(true);
    const creado = await crear();
    await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(await cancelarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token })).toEqual({ ok: false, error: "rechazado", detalle: "no_se_puede_cancelar" });
    expect(await reservadas(e.accesorioId, e.centroId)).toBe(2);
  });
});

describe("ver el pedido con el enlace", () => {
  it("trae el estado, la sucursal, las líneas y el total ya formateados, sin IMEI ni token", async () => {
    await guardarConfiguracion(true);
    await unidadEn(e.centroId);
    const creado = await crear({ lineas: [{ productoId: e.accesorioId, cantidad: 2 }, { productoId: e.equipoId, cantidad: 1 }] });
    const vista = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(vista.ok).toBe(true);
    if (!vista.ok) return;
    expect(vista.datos).toMatchObject({ codigo: creado.codigo, estado: "reservado", etiqueta: "Reservado", cliente: "Ana López", total: "$210.00", plazo: "Vence en 48 h", pagoSimulado: true, entrega: null });
    expect(vista.datos.sucursal.nombre).toBe("Sucursal Centro");
    expect(vista.datos.lineas.map((l) => [l.nombre, l.cantidad, l.precio, l.subtotal])).toEqual([
      ["Cable USB-C", 2, "$5.00", "$10.00"],
      ["Teléfono Alfa", 1, "$200.00", "$200.00"],
    ]);
    expect(JSON.stringify(vista)).not.toMatch(/identificador|imei|tokenDe|clave/i);
    expect(vista.datos.historial.map((h) => h.etiqueta)).toEqual(["Reservado"]);
  });

  it("con entrega local muestra la dirección y el estado de la entrega", async () => {
    const creado = await crear({ modalidad: "entrega", sucursalId: undefined, direccion: "Calle Los Pinos 12", referencia: "Portón negro" });
    const vista = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(vista.ok && vista.datos.entrega?.estado).toBe("pendiente");
    expect(vista.ok && vista.datos.entrega?.direccion).toBe("Calle Los Pinos 12");
    expect(vista.ok && vista.datos.entrega?.referencia).toBe("Portón negro");
  });

  it("después de pagar el pago ya no se ofrece y el historial suma el cambio", async () => {
    await guardarConfiguracion(true);
    const creado = await crear();
    await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    const vista = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(vista.ok && vista.datos).toMatchObject({ estado: "pagado", pagoSimulado: false, plazo: null });
    expect(vista.ok && vista.datos.historial.map((h) => h.etiqueta)).toEqual(["Reservado", "Pagado"]);
  });
});
