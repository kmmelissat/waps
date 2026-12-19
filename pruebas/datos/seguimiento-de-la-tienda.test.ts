import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio, pedido } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const cliente = vi.hoisted(() => ({ ip: "10.0.0.1" }));

vi.mock("next/headers", () => ({ headers: () => Promise.resolve(new Headers({ "x-forwarded-for": cliente.ip })) }));
vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(null) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { crearPedidoDeLaTienda, pedidoDeLaTienda, pagarPedidoDeLaTienda, cancelarPedidoDeLaTienda, buscarPedidoDeLaTienda } = await import("@/servidor/acciones/compra");
const { reiniciarLimites } = await import("@/servidor/limites");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

async function crear(telefono = "7744-9291") {
  const resultado = await crearPedidoDeLaTienda({
    clave: randomUUID(),
    lineas: [{ productoId: e.accesorioId, cantidad: 1 }],
    modalidad: "recoger",
    sucursalId: e.centroId,
    nombre: "Ana López",
    telefono,
  });
  if (!resultado.ok) throw new Error("no se creó");
  return resultado.datos;
}

async function guardarConfiguracionConPagos() {
  await db.delete(comercio);
  const configuracion = { ...configuracionTiendaCelulares, pagos: { simulados: true } };
  await db.insert(comercio).values({ nombre: configuracion.nombre, moneda: configuracion.moneda, localidad: configuracion.localidad, zonaHoraria: configuracion.zonaHoraria, configuracion });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  reiniciarLimites();
  cliente.ip = "10.0.0.1";
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(5), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

describe("buscar un pedido por código y teléfono", () => {
  it("lo encuentra aunque el código y el teléfono se escriban distinto, y devuelve su enlace", async () => {
    const creado = await crear("7744-9291");
    const respuesta = await buscarPedidoDeLaTienda({ codigo: creado.codigo.toLowerCase().replace("-", " "), telefono: "+503 7744 9291" });
    expect(respuesta).toEqual({ ok: true, datos: { codigo: creado.codigo, token: creado.token } });
  });

  it("un teléfono equivocado y un código que no existe responden exactamente igual", async () => {
    const creado = await crear();
    const equivocado = await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: "7000-0000" });
    const inexistente = await buscarPedidoDeLaTienda({ codigo: "P-ZZZZZZ", telefono: "7744-9291" });
    expect(equivocado).toEqual(inexistente);
    expect(equivocado).toMatchObject({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });

  it("un pedido hecho desde el panel también se encuentra con su teléfono y tiene su propio enlace", async () => {
    const creado = await crearPedido(db, {
      sucursalId: e.centroId,
      clienteNombre: "Luis Pérez",
      clienteTelefono: "7123-4567",
      creadoPorId: null,
      lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(1) }],
      ahora: new Date(),
    });
    if (!creado.ok) throw new Error("no se creó");
    const respuesta = await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: "71234567" });
    expect(respuesta.ok).toBe(true);
    if (!respuesta.ok) return;
    const vista = await pedidoDeLaTienda({ codigo: creado.codigo, token: respuesta.datos.token });
    expect(vista.ok && vista.datos.cliente).toBe("Luis Pérez");
    const [fila] = await db.select({ token: pedido.tokenDeSeguimiento }).from(pedido).where(eq(pedido.codigo, creado.codigo));
    expect(fila?.token).toBe(respuesta.datos.token);
  });

  it("corta a quien prueba demasiadas veces", async () => {
    const creado = await crear();
    for (let intento = 0; intento < 10; intento += 1) {
      await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: `7000-00${String(intento).padStart(2, "0")}` });
    }
    const siguiente = await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: "7744-9291" });
    expect(siguiente).toMatchObject({ ok: false, error: "rechazado", detalle: "demasiados_intentos" });
  });

  it("quien se equivoca con muchos códigos distintos sigue pudiendo buscar el suyo", async () => {
    const creado = await crear();
    for (let intento = 0; intento < 12; intento += 1) {
      await buscarPedidoDeLaTienda({ codigo: `P-AAAA${String(intento).padStart(2, "0")}`, telefono: "7000-0000" });
    }
    const respuesta = await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: "7744-9291" });
    expect(respuesta.ok).toBe(true);
  });

  it("los intentos sobre un mismo código se cortan aunque vengan de clientes distintos", async () => {
    const creado = await crear();
    for (let intento = 0; intento < 10; intento += 1) {
      cliente.ip = `10.0.1.${String(intento)}`;
      await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: `7000-00${String(intento).padStart(2, "0")}` });
    }
    cliente.ip = "10.0.2.1";
    const respuesta = await buscarPedidoDeLaTienda({ codigo: creado.codigo, telefono: "7744-9291" });
    expect(respuesta).toMatchObject({ ok: false, error: "rechazado", detalle: "demasiados_intentos" });
  });

  it("un cliente que busca sin parar se corta aunque cambie de código", async () => {
    for (let intento = 0; intento < 30; intento += 1) {
      await buscarPedidoDeLaTienda({ codigo: `P-BBBB${String(intento).padStart(2, "0")}`, telefono: "7000-0000" });
    }
    const respuesta = await buscarPedidoDeLaTienda({ codigo: "P-CCCCCC", telefono: "7000-0000" });
    expect(respuesta).toMatchObject({ ok: false, error: "rechazado", detalle: "demasiados_intentos" });
  });

  it("rechaza entradas con forma inválida", async () => {
    const respuesta = await buscarPedidoDeLaTienda({ codigo: "", telefono: "" });
    expect(respuesta).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});

describe("la línea de pasos del pedido", () => {
  it("avanza con el estado y marca el paso actual", async () => {
    await guardarConfiguracionConPagos();
    const creado = await crear();
    const inicial = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(inicial.ok && inicial.datos.pasos).toEqual([
      { etiqueta: "Reservado", situacion: "actual" },
      { etiqueta: "Pagado", situacion: "pendiente" },
      { etiqueta: "Preparado", situacion: "pendiente" },
      { etiqueta: "Entregado", situacion: "pendiente" },
    ]);
    await pagarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    const pagado = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(pagado.ok && pagado.datos.pasos.map((paso) => paso.situacion)).toEqual(["hecho", "actual", "pendiente", "pendiente"]);
  });

  it("un pedido cancelado no muestra línea de pasos", async () => {
    const creado = await crear();
    await cancelarPedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    const vista = await pedidoDeLaTienda({ codigo: creado.codigo, token: creado.token });
    expect(vista.ok && vista.datos.pasos).toEqual([]);
  });
});
