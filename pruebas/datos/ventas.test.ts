import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pedido, transicionDeEstado } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido } from "@/datos/pedidos/crear";
import { ventasPagadas } from "@/datos/pedidos/ventas";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(10);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(100) });
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.norteId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

const rango = { desde: new Date(Date.now() - 86_400_000), hasta: new Date(Date.now() + 86_400_000) };

async function pedidoPagado(sucursalId: string, cantidad: number, final: "pagado" | "cancelado" = "pagado") {
  const creado = await crearPedido(db, {
    sucursalId,
    clienteNombre: "Cliente",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(cantidad) }],
    ahora: new Date(),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  if (final === "cancelado") await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "cancelado", usuarioId: null, soloDesde: "cualquiera" });
  return creado.pedidoId;
}

describe("ventas pagadas", () => {
  it("suma el total de cada pedido pagado y deja fuera los cancelados", async () => {
    await pedidoPagado(e.centroId, 2);
    await pedidoPagado(e.centroId, 1, "cancelado");
    const ventas = await ventasPagadas(db, { alcance: "todas", ...rango });
    expect(ventas.map((venta) => venta.total)).toEqual([1000]);
  });

  it("respeta el alcance de sucursales", async () => {
    await pedidoPagado(e.centroId, 1);
    await pedidoPagado(e.norteId, 3);
    expect((await ventasPagadas(db, { alcance: [e.norteId], ...rango })).map((venta) => venta.total)).toEqual([1500]);
    expect(await ventasPagadas(db, { alcance: [], ...rango })).toEqual([]);
  });

  it("cuenta por la fecha del pago y no por la del pedido", async () => {
    const id = await pedidoPagado(e.centroId, 1);
    const antes = new Date(Date.now() - 5 * 86_400_000);
    await db.update(pedido).set({ creadoEn: antes }).where(eq(pedido.id, id));
    await db.update(transicionDeEstado).set({ creadoEn: antes }).where(eq(transicionDeEstado.entidadId, id));
    expect(await ventasPagadas(db, { alcance: "todas", ...rango })).toEqual([]);
    expect(await ventasPagadas(db, { alcance: "todas", desde: new Date(antes.getTime() - 1000), hasta: new Date(antes.getTime() + 1000) })).toHaveLength(1);
  });
});
