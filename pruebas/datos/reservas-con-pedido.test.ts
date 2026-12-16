import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, expectTypeOf, it } from "vitest";
import { reserva } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { reservarPorCantidad, reservarUnidad, type DatosDeReservaPorCantidad } from "@/datos/inventario/reservas";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, crearLineaDePedido, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId: e.centroId,
    cantidad: cantidadPositiva(5),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
});
afterAll(async () => {
  await conexion.end();
});

async function equipo() {
  return idDeUnidad(
    registrarEntradaDeUnidad(db, {
      productoId: e.equipoId,
      sucursalId: e.centroId,
      identificador: identificadorUnico(),
      condicion: "nuevo",
      costoCentavos: centavosNoNegativos(15000),
    }),
  );
}

describe("una reserva siempre pertenece a una línea de pedido", () => {
  it("la base rechaza insertar una reserva sin línea de pedido", async () => {
    let error: { code?: string; column_name?: string } | undefined;
    try {
      await conexion.unsafe(
        `insert into reserva (producto_id, sucursal_id, cantidad) values ('${e.accesorioId}','${e.centroId}',1)`,
      );
    } catch (causa) {
      error = causa as { code?: string; column_name?: string };
    }
    expect(error?.code).toBe("23502");
    expect(error?.column_name).toBe("pedido_linea_id");
  });

  it("los tipos exigen la línea de pedido al reservar", () => {
    expectTypeOf<DatosDeReservaPorCantidad["pedidoLineaId"]>().toEqualTypeOf<string>();
    expectTypeOf(reservarUnidad).parameter(2).toEqualTypeOf<string>();
  });

  it("reservar por cantidad sin línea de pedido falla y no aparta nada", async () => {
    const intento = reservarPorCantidad(db, {
      productoId: e.accesorioId,
      sucursalId: e.centroId,
      cantidad: cantidadPositiva(1),
      pedidoLineaId: undefined as never,
    });
    await expect(intento).rejects.toThrow();
    expect(await db.select().from(reserva)).toEqual([]);
  });

  it("reservar un equipo sin línea de pedido falla y lo deja disponible", async () => {
    const unidadId = await equipo();
    await expect(reservarUnidad(db, unidadId, undefined as never)).rejects.toThrow();
    expect(await db.select().from(reserva)).toEqual([]);
    expect((await reservarUnidad(db, unidadId, await crearLineaDePedido(db, e, { unidadId }))).ok).toBe(true);
  });

  it("con línea de pedido, la reserva queda ligada a ella", async () => {
    const lineaId = await crearLineaDePedido(db, e);
    const resultado = await reservarPorCantidad(db, {
      productoId: e.accesorioId,
      sucursalId: e.centroId,
      cantidad: cantidadPositiva(2),
      pedidoLineaId: lineaId,
    });
    expect(resultado.ok).toBe(true);
    expect((await db.select().from(reserva).where(eq(reserva.pedidoLineaId, lineaId))).map((r) => r.cantidad)).toEqual([2]);
  });
});
