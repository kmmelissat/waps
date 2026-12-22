import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido } from "@/datos/pedidos/crear";
import { lineasVendidas } from "@/datos/pedidos/lineas-vendidas";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(10);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(200) });
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.norteId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(200) });
});
afterAll(async () => {
  await conexion.end();
});

const rango = { desde: new Date(Date.now() - 86_400_000), hasta: new Date(Date.now() + 86_400_000) };

async function pedido(sucursalId: string, cantidad: number, final: "pagado" | "cancelado" | "pendiente" = "pagado") {
  const creado = await crearPedido(db, {
    sucursalId,
    clienteNombre: "Cliente",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(cantidad) }],
    ahora: new Date(),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  if (final !== "pendiente") await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  if (final === "cancelado") await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "cancelado", usuarioId: null, soloDesde: "cualquiera" });
  return creado.pedidoId;
}

describe("líneas vendidas", () => {
  it("trae producto, categoría, sucursal, precio y costo de lo pagado", async () => {
    const id = await pedido(e.centroId, 3);
    const lineas = await lineasVendidas(db, { alcance: "todas", ...rango });
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatchObject({ pedidoId: id, sucursalId: e.centroId, sucursal: "Sucursal Centro", categoria: "Accesorios", producto: "Cable USB-C", sku: "ACC-1", cantidad: 3, precio: 500, costo: 200 });
    expect(lineas[0]?.pagadoEn).toBeInstanceOf(Date);
  });

  it("deja fuera los cancelados y los que no se han pagado", async () => {
    await pedido(e.centroId, 1);
    await pedido(e.centroId, 1, "cancelado");
    await pedido(e.centroId, 1, "pendiente");
    expect(await lineasVendidas(db, { alcance: "todas", ...rango })).toHaveLength(1);
  });

  it("respeta el alcance de sucursales", async () => {
    await pedido(e.centroId, 1);
    await pedido(e.norteId, 1);
    expect((await lineasVendidas(db, { alcance: [e.norteId], ...rango })).map((l) => l.sucursalId)).toEqual([e.norteId]);
    expect(await lineasVendidas(db, { alcance: [], ...rango })).toEqual([]);
  });

  it("respeta el rango de fechas", async () => {
    await pedido(e.centroId, 1);
    const ayer = { desde: new Date(Date.now() - 3 * 86_400_000), hasta: new Date(Date.now() - 2 * 86_400_000) };
    expect(await lineasVendidas(db, { alcance: "todas", ...ayer })).toEqual([]);
  });

  it("el costo es el de cuando se vendió, aunque el promedio del producto cambie después", async () => {
    await pedido(e.centroId, 1);
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(400) });
    expect((await lineasVendidas(db, { alcance: "todas", ...rango }))[0]?.costo).toBe(200);
  });
});
