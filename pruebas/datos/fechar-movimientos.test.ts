import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { existencia, movimientoInventario, transicionDeEstado } from "@/datos/esquema";
import { fecharMovimientos } from "@/datos/inventario/fechar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { reconstruirSeries } from "@/datos/inventario/simulacion";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

const dia = 86_400_000;
const ahora = new Date("2026-12-20T15:00:00.000Z");
const haceDias = (dias: number) => new Date(ahora.getTime() - dias * dia);

async function entregarPedido(cantidad: number) {
  const creado = await crearPedido(db, {
    sucursalId: e.centroId,
    clienteNombre: "Cliente",
    creadoPorId: null,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(cantidad) }],
    ahora,
  });
  if (!creado.ok) {
    throw new Error("No se creó el pedido");
  }
  for (const paso of ["pagado", "preparado", "entregado"]) {
    const cambio = await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: paso, usuarioId: null, soloDesde: "cualquiera" });
    if (!cambio.ok) {
      throw new Error(`No pasó a ${paso}`);
    }
  }
  return creado.pedidoId;
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

describe("fechar los movimientos de la semilla", () => {
  it("deja la entrada, la entrega y la reposición en su día y el stock reconstruido igual al real", async () => {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100), motivo: "carga inicial" });
    const pedidoId = await entregarPedido(3);
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(5), costoUnitarioCentavos: centavosNoNegativos(100), motivo: "reposición" });
    await db.update(transicionDeEstado).set({ creadoEn: haceDias(3.5) }).where(and(eq(transicionDeEstado.entidadId, pedidoId), eq(transicionDeEstado.a, "entregado")));

    await fecharMovimientos(db, { entradasIniciales: haceDias(20.5), reposiciones: [{ productoId: e.accesorioId, sucursalId: e.centroId, en: haceDias(8.5) }] });

    const movimientos = await db.select().from(movimientoInventario).where(eq(movimientoInventario.productoId, e.accesorioId));
    const fechaDe = (motivo: string) => movimientos.find((m) => m.motivo === motivo)?.creadoEn.getTime();
    expect(fechaDe("carga inicial")).toBe(haceDias(20.5).getTime());
    expect(fechaDe("reposición")).toBe(haceDias(8.5).getTime());
    expect(movimientos.find((m) => m.tipo === "salida")?.creadoEn.getTime()).toBe(haceDias(3.5).getTime());

    const [serie] = await reconstruirSeries(db, { sucursalesIds: "todas", hasta: ahora, dias: 25 });
    const [real] = await db.select().from(existencia).where(eq(existencia.productoId, e.accesorioId));
    expect(serie?.stockAlCierre).toBe(real?.cantidad);
    expect(serie?.stockPorDia[3]).toBe(0);
    expect(serie?.stockPorDia[5]).toBe(10);
    expect(serie?.stockPorDia[17]).toBe(15);
    expect(serie?.stockPorDia[22]).toBe(12);
  });
});
