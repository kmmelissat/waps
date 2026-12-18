import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { producto } from "@/datos/esquema";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { validarCarritoDeLaTienda } = await import("@/servidor/acciones/tienda");
const { crearPedidoDeSucursal } = await import("@/servidor/acciones/pedidos");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

async function stock(productoId: string, sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), costoUnitarioCentavos: centavosNoNegativos(100) });
}

async function unidad(sucursalId: string) {
  const resultado = await registrarEntradaDeUnidad(db, {
    productoId: e.equipoId,
    sucursalId,
    identificador: identificadorUnico(),
    condicion: "nuevo",
    costoCentavos: centavosNoNegativos(10_000),
  });
  if (!resultado.ok) throw new Error("no se registró la unidad");
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
});
afterAll(async () => {
  await conexion.end();
});

describe("validar el carrito de la tienda", () => {
  it("no necesita sesión y calcula precios, subtotales y total en el servidor", async () => {
    await stock(e.accesorioId, e.centroId, 5);
    const resultado = await validarCarritoDeLaTienda({ lineas: [{ productoId: e.accesorioId, cantidad: 3 }] });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.lineas[0]).toMatchObject({ nombre: "Cable USB-C", precio: "$5.00", subtotal: "$15.00", cantidad: 3, estado: "ok", maximo: 5 });
    expect(resultado.datos.total).toBe("$15.00");
    expect(resultado.datos.sucursalesConTodo.map((s) => s.nombre)).toEqual(["Sucursal Centro"]);
    expect(resultado.datos.puedeContinuar).toBe(true);
  });

  it("marca 'ya no hay' cuando una sola sucursal no alcanza, aunque entre dos sí", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    await stock(e.accesorioId, e.norteId, 3);
    const resultado = await validarCarritoDeLaTienda({ lineas: [{ productoId: e.accesorioId, cantidad: 5 }] });
    expect(resultado.ok && resultado.datos.lineas[0]).toMatchObject({ estado: "ya_no_hay", maximo: 3 });
    expect(resultado.ok && resultado.datos.puedeContinuar).toBe(false);
  });

  it("un equipo va de a uno y cuenta como disponible si hay una unidad en alguna sucursal", async () => {
    await unidad(e.norteId);
    const resultado = await validarCarritoDeLaTienda({ lineas: [{ productoId: e.equipoId, cantidad: 3 }] });
    expect(resultado.ok && resultado.datos.lineas[0]).toMatchObject({ cantidad: 1, estado: "ok", tipo: "unidad", precio: "$200.00" });
    expect(JSON.stringify(resultado)).not.toMatch(/identificador|imei/i);
  });

  it("lo reservado por otro pedido ya no cuenta", async () => {
    await stock(e.accesorioId, e.centroId, 2);
    sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
    const pedido = await crearPedidoDeSucursal({ sucursalId: e.centroId, clienteNombre: "Ana", lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: 2 }] });
    expect(pedido.ok).toBe(true);
    sesion.actual = null;
    const resultado = await validarCarritoDeLaTienda({ lineas: [{ productoId: e.accesorioId, cantidad: 1 }] });
    expect(resultado.ok && resultado.datos.lineas[0]?.estado).toBe("ya_no_hay");
  });

  it("avisa del cambio de precio con los dos valores ya formateados", async () => {
    await stock(e.accesorioId, e.centroId, 2);
    const resultado = await validarCarritoDeLaTienda({ lineas: [{ productoId: e.accesorioId, cantidad: 1, precioVisto: 400 }] });
    expect(resultado.ok && resultado.datos.lineas[0]?.precioCambio).toEqual({ antes: "$4.00", ahora: "$5.00", ahoraCentavos: 500 });
  });

  it("un producto inactivo o desconocido queda como no disponible y no entra en el total", async () => {
    await stock(e.accesorioId, e.centroId, 2);
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.accesorioId));
    const resultado = await validarCarritoDeLaTienda({
      lineas: [
        { productoId: e.accesorioId, cantidad: 1 },
        { productoId: "6f1d3c1e-0000-4000-8000-000000000000", cantidad: 1 },
      ],
    });
    expect(resultado.ok && resultado.datos.lineas.map((l) => l.estado)).toEqual(["no_disponible", "no_disponible"]);
    expect(resultado.ok && resultado.datos.total).toBe("$0.00");
    expect(resultado.ok && resultado.datos.puedeContinuar).toBe(false);
  });

  it("rechaza un carrito con demasiadas líneas, cantidades absurdas o ids que no son ids", async () => {
    expect((await validarCarritoDeLaTienda({ lineas: Array.from({ length: 21 }, () => ({ productoId: e.accesorioId, cantidad: 1 })) })).ok).toBe(false);
    expect((await validarCarritoDeLaTienda({ lineas: [{ productoId: e.accesorioId, cantidad: 0 }] })).ok).toBe(false);
    expect((await validarCarritoDeLaTienda({ lineas: [{ productoId: e.accesorioId, cantidad: 100 }] })).ok).toBe(false);
    expect((await validarCarritoDeLaTienda({ lineas: [{ productoId: "x", cantidad: 1 }] })).ok).toBe(false);
  });

  it("un carrito vacío es válido y no deja continuar", async () => {
    const resultado = await validarCarritoDeLaTienda({ lineas: [] });
    expect(resultado.ok && resultado.datos).toMatchObject({ lineas: [], total: "$0.00", puedeContinuar: false });
  });
});
