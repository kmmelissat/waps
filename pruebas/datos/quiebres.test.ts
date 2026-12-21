import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { movimientoInventario, pedido, pedidoLinea, producto, reglaDeReorden, transicionDeEstado } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { leerQuiebres, type AjustesDeQuiebres } from "@/datos/inventario/quiebres";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

const dia = 86_400_000;
const ahora = new Date("2026-12-20T15:00:00.000Z");
const haceDias = (dias: number) => new Date(ahora.getTime() - dias * dia);
const ajustes: AjustesDeQuiebres = { diasDeVentana: 28, diasDeCobertura: 14, porDefecto: { diasDeEntregaProveedor: 7, reserva: 2 } };

async function stock(productoId: string, sucursalId: string, cantidad: number, antiguedadEnDias: number) {
  await registrarEntradaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), costoUnitarioCentavos: centavosNoNegativos(100) });
  await db.update(movimientoInventario).set({ creadoEn: haceDias(antiguedadEnDias) }).where(eq(movimientoInventario.productoId, productoId));
}

let contador = 0;
async function venta(opciones: { productoId: string; sucursalId: string; cantidad: number; pagadoHaceDias: number | null; estado?: string }) {
  contador += 1;
  const [creado] = await db
    .insert(pedido)
    .values({ codigo: `Q-${contador}`, sucursalId: opciones.sucursalId, clienteNombre: "Cliente", estado: opciones.estado ?? (opciones.pagadoHaceDias === null ? "reservado" : "pagado") })
    .returning({ id: pedido.id });
  const pedidoId = creado?.id ?? "";
  await db.insert(pedidoLinea).values({ pedidoId, productoId: opciones.productoId, cantidad: opciones.cantidad, precioCentavos: 500, costoCentavos: 100 });
  if (opciones.pagadoHaceDias !== null) {
    await db.insert(transicionDeEstado).values({ entidad: "pedido", entidadId: pedidoId, de: "reservado", a: "pagado", creadoEn: haceDias(opciones.pagadoHaceDias) });
  }
}

async function filaDe(productoId: string, sucursalId: string, sucursalesIds: readonly string[] | "todas" = "todas") {
  const filas = await leerQuiebres(db, { sucursalesIds, ahora, ajustes });
  return filas.find((fila) => fila.productoId === productoId && fila.sucursalId === sucursalId);
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await db.update(producto).set({ proveedorId: e.proveedorId }).where(eq(producto.id, e.accesorioId));
  contador = 0;
});
afterAll(async () => {
  await conexion.end();
});

describe("quiebres", () => {
  it("cuenta lo vendido y pagado en la ventana, y calcula días que alcanza y reorden con los días del proveedor", async () => {
    await stock(e.accesorioId, e.centroId, 12, 40);
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 10, pagadoHaceDias: 5 });
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 18, pagadoHaceDias: 20 });
    const fila = await filaDe(e.accesorioId, e.centroId);
    expect(fila).toMatchObject({ unidadesVendidas: 28, diasDeHistorial: 40, disponible: 12, regla: { diasDeEntregaProveedor: 5, reserva: 2, origen: "proveedor" } });
    expect(fila?.evaluacion).toMatchObject({ puntoDeReorden: 7, diasQueAlcanza: 12, estado: "bien" });
  });

  it("no cuenta pedidos cancelados, sin pagar ni pagados fuera de la ventana", async () => {
    await stock(e.accesorioId, e.centroId, 12, 40);
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 3, pagadoHaceDias: 3, estado: "cancelado" });
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 4, pagadoHaceDias: null });
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 5, pagadoHaceDias: 29 });
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 1, pagadoHaceDias: 27 });
    expect((await filaDe(e.accesorioId, e.centroId))?.unidadesVendidas).toBe(1);
  });

  it("lo vendido en una sucursal no cuenta para la otra", async () => {
    await stock(e.accesorioId, e.centroId, 12, 40);
    await stock(e.accesorioId, e.norteId, 12, 40);
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 6, pagadoHaceDias: 2 });
    expect((await filaDe(e.accesorioId, e.norteId))?.unidadesVendidas).toBe(0);
    expect((await filaDe(e.accesorioId, e.centroId))?.unidadesVendidas).toBe(6);
  });

  it("la regla del producto gana sobre la de la categoría y la del proveedor", async () => {
    await stock(e.accesorioId, e.centroId, 12, 40);
    await db.insert(reglaDeReorden).values([
      { categoriaId: e.categoriaAccesoriosId, diasDeEntregaProveedor: 9, reserva: 4 },
      { productoId: e.accesorioId, diasDeEntregaProveedor: 3, reserva: 1 },
    ]);
    expect((await filaDe(e.accesorioId, e.centroId))?.regla).toEqual({ diasDeEntregaProveedor: 3, reserva: 1, origen: "producto" });
  });

  it("sin movimientos no hay historial y no se inventa un quiebre", async () => {
    const fila = await filaDe(e.accesorioId, e.centroId);
    expect(fila).toMatchObject({ diasDeHistorial: 0, evaluacion: { estado: "sin_historial", diasQueAlcanza: null, puntoDeReorden: null } });
  });

  it("con poco stock y ventas altas hay que reponer ya, y sale antes que lo que no tiene historial", async () => {
    await stock(e.accesorioId, e.centroId, 4, 40);
    await venta({ productoId: e.accesorioId, sucursalId: e.centroId, cantidad: 28, pagadoHaceDias: 10 });
    const filas = await leerQuiebres(db, { sucursalesIds: "todas", ahora, ajustes });
    expect(filas[0]).toMatchObject({ productoId: e.accesorioId, sucursalId: e.centroId, evaluacion: { estado: "reponer_ya", cantidadSugerida: 19 + 2 - 4 } });
    expect(filas.at(-1)?.evaluacion.estado).toBe("sin_historial");
  });

  it("solo ve las sucursales que se le piden", async () => {
    await stock(e.accesorioId, e.centroId, 12, 40);
    await stock(e.accesorioId, e.norteId, 12, 40);
    const filas = await leerQuiebres(db, { sucursalesIds: [e.norteId], ahora, ajustes });
    expect(new Set(filas.map((fila) => fila.sucursalId))).toEqual(new Set([e.norteId]));
    expect(await leerQuiebres(db, { sucursalesIds: [], ahora, ajustes })).toEqual([]);
  });
});
