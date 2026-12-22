import { desc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { existencia, movimientoInventario, pedido, pedidoLinea, reglaDeReorden, transicionDeEstado } from "@/datos/esquema";
import { registrarEntradaPorCantidad, registrarSalidaPorCantidad } from "@/datos/inventario/por-cantidad";
import type { AjustesDeQuiebres } from "@/datos/inventario/quiebres";
import { reconstruirSeries, simularConHistorial } from "@/datos/inventario/simulacion";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

const dia = 86_400_000;
const ahora = new Date("2026-12-20T15:00:00.000Z");
const haceDias = (dias: number) => new Date(ahora.getTime() - dias * dia);

async function fecharUltimoMovimiento(productoId: string, cuando: Date) {
  const [ultimo] = await db.select({ id: movimientoInventario.id }).from(movimientoInventario).where(eq(movimientoInventario.productoId, productoId)).orderBy(desc(movimientoInventario.creadoEn)).limit(1);
  await db.update(movimientoInventario).set({ creadoEn: cuando }).where(eq(movimientoInventario.id, ultimo?.id ?? ""));
}

async function entrada(productoId: string, sucursalId: string, cantidad: number, hace: number) {
  await registrarEntradaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), costoUnitarioCentavos: centavosNoNegativos(100) });
  await fecharUltimoMovimiento(productoId, haceDias(hace));
}

async function salida(productoId: string, sucursalId: string, cantidad: number, hace: number) {
  await registrarSalidaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), motivo: "venta" });
  await fecharUltimoMovimiento(productoId, haceDias(hace));
}

let contador = 0;
async function ventaPagada(productoId: string, sucursalId: string, cantidad: number, hace: number, estado = "pagado") {
  contador += 1;
  const [creado] = await db.insert(pedido).values({ codigo: `S-${contador}`, sucursalId, clienteNombre: "Cliente", estado }).returning({ id: pedido.id });
  const pedidoId = creado?.id ?? "";
  await db.insert(pedidoLinea).values({ pedidoId, productoId, cantidad, precioCentavos: 500, costoCentavos: 100 });
  await db.insert(transicionDeEstado).values({ entidad: "pedido", entidadId: pedidoId, de: "reservado", a: "pagado", creadoEn: haceDias(hace) });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  contador = 0;
});
afterAll(async () => {
  await conexion.end();
});

describe("reconstruir el stock y las ventas de cada día", () => {
  it("el stock reconstruido hasta hoy es exactamente el stock real", async () => {
    await entrada(e.accesorioId, e.centroId, 20, 10);
    await salida(e.accesorioId, e.centroId, 5, 3.5);
    await entrada(e.accesorioId, e.norteId, 7, 2.5);
    const series = await reconstruirSeries(db, { sucursalesIds: "todas", hasta: ahora, dias: 5 });
    const reales = await db.select().from(existencia);
    expect(reales.length).toBeGreaterThan(0);
    for (const real of reales) {
      const serie = series.find((s) => s.productoId === real.productoId && s.sucursalId === real.sucursalId);
      expect(serie?.stockAlCierre).toBe(real.cantidad);
    }
  });

  it("el stock de cada día incluye lo anterior a la ventana y los movimientos de los días previos", async () => {
    await entrada(e.accesorioId, e.centroId, 20, 10);
    await salida(e.accesorioId, e.centroId, 5, 3.5);
    const [serie] = await reconstruirSeries(db, { sucursalesIds: "todas", hasta: ahora, dias: 5 });
    expect(serie?.stockPorDia).toEqual([20, 20, 15, 15, 15]);
    expect(serie?.stockAlCierre).toBe(15);
  });

  it("las ventas son lo pagado cada día, sin cancelados ni pagados fuera de la ventana", async () => {
    await entrada(e.accesorioId, e.centroId, 20, 10);
    await ventaPagada(e.accesorioId, e.centroId, 4, 3.5);
    await ventaPagada(e.accesorioId, e.centroId, 2, 3.2);
    await ventaPagada(e.accesorioId, e.centroId, 9, 3.5, "cancelado");
    await ventaPagada(e.accesorioId, e.centroId, 8, 9);
    const [serie] = await reconstruirSeries(db, { sucursalesIds: "todas", hasta: ahora, dias: 5 });
    expect(serie?.ventasPorDia).toEqual([0, 6, 0, 0, 0]);
  });

  it("suma varios movimientos y varias ventas del mismo día, y separa productos y sucursales", async () => {
    await entrada(e.accesorioId, e.centroId, 20, 10);
    await salida(e.accesorioId, e.centroId, 3, 3.6);
    await salida(e.accesorioId, e.centroId, 2, 3.4);
    await entrada(e.accesorioId, e.norteId, 7, 3.5);
    await ventaPagada(e.accesorioId, e.centroId, 1, 3.5);
    await ventaPagada(e.accesorioId, e.centroId, 2, 3.4);
    await ventaPagada(e.accesorioId, e.norteId, 5, 3.5);
    const series = await reconstruirSeries(db, { sucursalesIds: "todas", hasta: ahora, dias: 5 });
    const centro = series.find((s) => s.sucursalId === e.centroId);
    const norte = series.find((s) => s.sucursalId === e.norteId);
    expect(centro?.stockPorDia).toEqual([20, 20, 15, 15, 15]);
    expect(centro?.ventasPorDia).toEqual([0, 3, 0, 0, 0]);
    expect(centro?.stockAlCierre).toBe(15);
    expect(norte?.stockPorDia).toEqual([0, 0, 7, 7, 7]);
    expect(norte?.ventasPorDia).toEqual([0, 5, 0, 0, 0]);
    expect(norte?.primerDia).toBe(1);
  });

  it("respeta la lista de sucursales y una lista vacía no devuelve nada", async () => {
    await entrada(e.accesorioId, e.centroId, 20, 10);
    await entrada(e.accesorioId, e.norteId, 7, 10);
    const soloNorte = await reconstruirSeries(db, { sucursalesIds: [e.norteId], hasta: ahora, dias: 5 });
    expect(soloNorte.map((s) => s.sucursalId)).toEqual([e.norteId]);
    expect(await reconstruirSeries(db, { sucursalesIds: [], hasta: ahora, dias: 5 })).toEqual([]);
  });
});

const ajustes: AjustesDeQuiebres = { diasDeVentana: 3, diasDeCobertura: 1, porDefecto: { diasDeEntregaProveedor: 2, reserva: 0 } };

async function historialConQuiebre() {
  await entrada(e.accesorioId, e.centroId, 10, 10);
  await ventaPagada(e.accesorioId, e.centroId, 9, 4.5);
  await salida(e.accesorioId, e.centroId, 9, 4.5);
  await salida(e.accesorioId, e.centroId, 1, 2.5);
}

describe("simular con el historial de cada producto", () => {
  it("usa la regla por defecto y cuenta el quiebre real como acierto", async () => {
    await historialConQuiebre();
    const resultado = await simularConHistorial(db, { sucursalesIds: "todas", hasta: ahora, dias: 10, ajustes });
    expect(resultado.diasEvaluados).toBe(7);
    expect(resultado.aciertos).toBeGreaterThanOrEqual(1);
    expect(resultado.aciertos + resultado.falsasAlarmas + resultado.noDetectados + resultado.silenciosCorrectos).toBe(7);
  });

  it("la regla propia del producto gana sobre la de por defecto", async () => {
    await historialConQuiebre();
    await db.insert(reglaDeReorden).values({ productoId: e.accesorioId, diasDeEntregaProveedor: 1, reserva: 0 });
    const resultado = await simularConHistorial(db, { sucursalesIds: "todas", hasta: ahora, dias: 10, ajustes });
    expect(resultado.diasEvaluados).toBe(8);
  });

  it("no cuenta como quiebre los días anteriores a la primera entrada del producto", async () => {
    await entrada(e.accesorioId, e.centroId, 10, 4);
    const resultado = await simularConHistorial(db, { sucursalesIds: "todas", hasta: ahora, dias: 10, ajustes });
    expect(resultado).toEqual({ aciertos: 0, falsasAlarmas: 0, noDetectados: 0, silenciosCorrectos: 1, diasEvaluados: 1 });
  });

  it("una lista de sucursales vacía da ceros", async () => {
    await historialConQuiebre();
    const resultado = await simularConHistorial(db, { sucursalesIds: [], hasta: ahora, dias: 10, ajustes });
    expect(resultado).toEqual({ aciertos: 0, falsasAlarmas: 0, noDetectados: 0, silenciosCorrectos: 0, diasEvaluados: 0 });
  });
});
