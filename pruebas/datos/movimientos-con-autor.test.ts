import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cargaInicial, movimientoInventario, pedido } from "@/datos/esquema";
import { registrarEntradaPorCantidad, registrarSalidaPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradasDeCarga } from "@/datos/inventario/por-lote";
import { registrarEntradaDeUnidad, trasladarUnidad } from "@/datos/inventario/por-unidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

describe("los movimientos guardan quién, por qué y de qué pedido", () => {
  it("la entrada y la salida por cantidad guardan usuario y motivo", async () => {
    await registrarEntradaPorCantidad(db, {
      productoId: e.accesorioId,
      sucursalId: e.centroId,
      cantidad: cantidadPositiva(5),
      costoUnitarioCentavos: centavosNoNegativos(100),
      motivo: "Compra a proveedor",
      usuarioId: e.usuarioId,
    });
    await registrarSalidaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(1), motivo: "Muestra", usuarioId: e.usuarioId });
    const movimientos = await db.select().from(movimientoInventario);
    expect(movimientos).toHaveLength(2);
    expect(movimientos.every((m) => m.usuarioId === e.usuarioId && m.motivo !== null)).toBe(true);
  });

  it("la entrada y el traslado de un equipo guardan usuario, y la entrada su motivo", async () => {
    const unidadId = await idDeUnidad(
      registrarEntradaDeUnidad(db, {
        productoId: e.equipoId,
        sucursalId: e.centroId,
        identificador: identificadorUnico(),
        condicion: "nuevo",
        costoCentavos: centavosNoNegativos(15000),
        motivo: "Compra a proveedor",
        usuarioId: e.usuarioId,
      }),
    );
    expect(await trasladarUnidad(db, unidadId, e.norteId, e.usuarioId)).toEqual({ ok: true });
    const movimientos = await db.select().from(movimientoInventario);
    expect(movimientos).toHaveLength(3);
    expect(movimientos.every((m) => m.usuarioId === e.usuarioId)).toBe(true);
    expect(movimientos.find((m) => m.tipo === "entrada")?.motivo).toBe("Compra a proveedor");
  });

  it("la entrada de una carga guarda quién la aplicó y por qué", async () => {
    const [carga] = await db
      .insert(cargaInicial)
      .values({ nombreArchivo: "a.xlsx", huellaArchivo: "h1", huellaContenido: "h2", subidaPorId: e.usuarioId })
      .returning({ id: cargaInicial.id });
    await db.transaction((tx) =>
      registrarEntradasDeCarga(
        tx,
        carga?.id ?? "",
        [{ clave: "1", productoId: e.accesorioId, sucursalId: e.centroId, tipo: "cantidad", identificador: null, condicion: null, grado: null, cantidad: 3, costoCentavos: 100 }],
        e.usuarioId,
      ),
    );
    const [movimiento] = await db.select().from(movimientoInventario);
    expect(movimiento).toMatchObject({ usuarioId: e.usuarioId, motivo: "Carga inicial" });
  });

  it("la venta guarda el pedido, quién entregó y un motivo que nombra el pedido", async () => {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(5), costoUnitarioCentavos: centavosNoNegativos(100) });
    const creado = await crearPedido(db, {
      sucursalId: e.centroId,
      clienteNombre: "Cliente Uno",
      creadoPorId: e.usuarioId,
      lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(2) }],
      ahora: new Date(),
    });
    if (!creado.ok) throw new Error(creado.motivo);
    for (const a of ["pagado", "preparado", "entregado"]) {
      expect(await cambiarEstadoDePedido(db, { id: creado.pedidoId, a, usuarioId: e.usuarioId, soloDesde: "cualquiera" })).toEqual({ ok: true });
    }
    const [fila] = await db.select({ codigo: pedido.codigo }).from(pedido).where(eq(pedido.id, creado.pedidoId));
    const venta = (await db.select().from(movimientoInventario)).find((m) => m.tipo === "salida");
    expect(venta).toMatchObject({ pedidoId: creado.pedidoId, usuarioId: e.usuarioId });
    expect(venta?.motivo).toContain(fila?.codigo ?? "sin-codigo");
  });
});
