import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { efectoDePedidoEnReservas, estadoDePedidoSinPagar, estadosDePedido } from "@/config/estados";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { reservarPorCantidad, reservarUnidad } from "@/datos/inventario/reservas";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { vencerPedidosSinPagar } from "@/datos/pedidos/vencer-sin-pagar";
import {
  existencia,
  movimientoInventario,
  pedido,
  pedidoLinea,
  reserva,
  transicionDeEstado,
  unidad,
} from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, crearLineaDePedido, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(40);
let e: Escenario;
let contador = 0;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, {
    productoId: e.accesorioId,
    sucursalId: e.centroId,
    cantidad: cantidadPositiva(100),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
});
afterAll(async () => {
  await conexion.end();
});

const horasAtras = (horas: number) => new Date(Date.now() - horas * 3_600_000);

interface PedidoCreado {
  readonly pedidoId: string;
  readonly lineaId: string;
  readonly unidadId: string | null;
}

async function pedidoConReserva(opciones: {
  readonly estado?: string;
  readonly creadoEn?: Date;
  readonly porUnidad?: boolean;
}): Promise<PedidoCreado> {
  contador += 1;
  const [creado] = await db
    .insert(pedido)
    .values({
      codigo: `P-${contador}-${Math.random().toString(36).slice(2, 7)}`,
      sucursalId: e.centroId,
      clienteNombre: "Cliente Uno",
      estado: opciones.estado ?? estadosDePedido.inicial,
      ...(opciones.creadoEn === undefined ? {} : { creadoEn: opciones.creadoEn }),
    })
    .returning({ id: pedido.id });
  if (!creado) throw new Error("sin pedido");
  const unidadId = opciones.porUnidad
    ? await idDeUnidad(
        registrarEntradaDeUnidad(db, {
          productoId: e.equipoId,
          sucursalId: e.centroId,
          identificador: identificadorUnico(),
          condicion: "nuevo",
          costoCentavos: centavosNoNegativos(15000),
        }),
      )
    : null;
  const [linea] = await db
    .insert(pedidoLinea)
    .values({
      pedidoId: creado.id,
      productoId: opciones.porUnidad ? e.equipoId : e.accesorioId,
      unidadId,
      cantidad: 1,
      precioCentavos: 500,
      costoCentavos: 100,
    })
    .returning({ id: pedidoLinea.id });
  if (!linea) throw new Error("sin línea");
  const reservada = unidadId
    ? await reservarUnidad(db, unidadId, linea.id)
    : await reservarPorCantidad(db, {
        productoId: e.accesorioId,
        sucursalId: e.centroId,
        cantidad: cantidadPositiva(1),
        pedidoLineaId: linea.id,
      });
  if (!reservada.ok) throw new Error(`sin reserva: ${reservada.motivo}`);
  return { pedidoId: creado.id, lineaId: linea.id, unidadId };
}

async function estadoDeReserva(lineaId: string) {
  const [fila] = await db.select().from(reserva).where(eq(reserva.pedidoLineaId, lineaId));
  return fila?.estado;
}

async function estadoDelPedido(pedidoId: string) {
  const [fila] = await db.select().from(pedido).where(eq(pedido.id, pedidoId));
  return fila?.estado;
}

async function existenciaDelAccesorio() {
  const [fila] = await db.select().from(existencia).where(eq(existencia.productoId, e.accesorioId));
  return fila;
}

async function unidadPorId(unidadId: string | null) {
  const [fila] = await db.select().from(unidad).where(eq(unidad.id, unidadId ?? ""));
  return fila;
}

async function transicionar(pedidoId: string, a: string) {
  return cambiarEstadoDePedido(db, { id: pedidoId, a, usuarioId: e.usuarioId, soloDesde: "cualquiera" });
}

describe("la configuración de reservas", () => {
  it("los efectos y el vencimiento apuntan a estados que existen en el diagrama", () => {
    const estados = Object.keys(estadosDePedido.transiciones);
    for (const estado of Object.keys(efectoDePedidoEnReservas)) {
      expect(estados).toContain(estado);
    }
    expect(estados).toContain(estadoDePedidoSinPagar);
    expect(estadosDePedido.inicial).toBe(estadoDePedidoSinPagar);
  });

  it("el plazo de pago por defecto es de 48 horas", () => {
    expect(configuracionTiendaCelulares.reservas.horasParaPagar).toBe(48);
  });
});

describe("cancelar un pedido libera sus reservas", () => {
  it.each(["reservado", "pagado", "preparado"])("desde %s, producto por cantidad", async (estado) => {
    const { pedidoId, lineaId } = await pedidoConReserva({ estado });
    expect((await existenciaDelAccesorio())?.reservada).toBe(1);
    expect((await transicionar(pedidoId, "cancelado")).ok).toBe(true);
    expect(await estadoDeReserva(lineaId)).toBe("liberada");
    expect((await existenciaDelAccesorio())?.reservada).toBe(0);
    expect((await existenciaDelAccesorio())?.cantidad).toBe(100);
    expect(await conciliar(db)).toEqual([]);
  });

  it("equipo por unidad: vuelve a estar disponible y se puede reservar de nuevo", async () => {
    const { pedidoId, lineaId, unidadId } = await pedidoConReserva({ porUnidad: true });
    expect((await unidadPorId(unidadId))?.estado).toBe("reservada");
    expect((await transicionar(pedidoId, "cancelado")).ok).toBe(true);
    expect(await estadoDeReserva(lineaId)).toBe("liberada");
    expect((await unidadPorId(unidadId))?.estado).toBe("disponible");
    const lineaNueva = await crearLineaDePedido(db, e, { unidadId: unidadId ?? "" });
    expect((await reservarUnidad(db, unidadId ?? "", lineaNueva)).ok).toBe(true);
    expect(await conciliar(db)).toEqual([]);
  });
});

describe("entregar un pedido consume sus reservas", () => {
  it("producto por cantidad: baja la existencia y registra la salida", async () => {
    const { pedidoId, lineaId } = await pedidoConReserva({ estado: "preparado" });
    expect((await transicionar(pedidoId, "entregado")).ok).toBe(true);
    expect(await estadoDeReserva(lineaId)).toBe("consumida");
    const fila = await existenciaDelAccesorio();
    expect(fila?.cantidad).toBe(99);
    expect(fila?.reservada).toBe(0);
    const salidas = await db
      .select()
      .from(movimientoInventario)
      .where(and(eq(movimientoInventario.productoId, e.accesorioId), eq(movimientoInventario.tipo, "salida")));
    expect(salidas.map((salida) => salida.cantidad)).toEqual([-1]);
    expect(await conciliar(db)).toEqual([]);
  });

  it("equipo por unidad: queda vendido", async () => {
    const { pedidoId, unidadId } = await pedidoConReserva({ estado: "preparado", porUnidad: true });
    expect((await transicionar(pedidoId, "entregado")).ok).toBe(true);
    expect((await unidadPorId(unidadId))?.estado).toBe("vendida");
    expect(await conciliar(db)).toEqual([]);
  });

  it("si la reserva ya no está activa, no se entrega y nada cambia", async () => {
    const { pedidoId, lineaId } = await pedidoConReserva({ estado: "preparado" });
    await db.update(reserva).set({ estado: "liberada" }).where(eq(reserva.pedidoLineaId, lineaId));
    await db.update(existencia).set({ reservada: 0 }).where(eq(existencia.productoId, e.accesorioId));
    const resultado = await transicionar(pedidoId, "entregado");
    expect(resultado).toEqual({ ok: false, motivo: "reserva_no_vigente" });
    expect(await estadoDelPedido(pedidoId)).toBe("preparado");
    expect((await existenciaDelAccesorio())?.cantidad).toBe(100);
  });

  it("un pedido con varias líneas se entrega entero o no se entrega", async () => {
    const primero = await pedidoConReserva({ estado: "preparado" });
    const [segunda] = await db
      .insert(pedidoLinea)
      .values({ pedidoId: primero.pedidoId, productoId: e.accesorioId, cantidad: 2, precioCentavos: 500, costoCentavos: 100 })
      .returning({ id: pedidoLinea.id });
    const resultado = await transicionar(primero.pedidoId, "entregado");
    expect(resultado).toEqual({ ok: false, motivo: "reserva_no_vigente" });
    expect(await estadoDelPedido(primero.pedidoId)).toBe("preparado");
    expect(await estadoDeReserva(primero.lineaId)).toBe("activa");
    expect(segunda).toBeDefined();
    expect(await conciliar(db)).toEqual([]);
  });
});

describe("las reservas de pedidos sin pagar vencen", () => {
  it("cancela el pedido vencido, libera el stock y deja la transición sin usuario en el historial", async () => {
    const { pedidoId, lineaId } = await pedidoConReserva({ creadoEn: horasAtras(49) });
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() })).toBe(1);
    expect(await estadoDelPedido(pedidoId)).toBe("cancelado");
    const historial = await db.select().from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, pedidoId));
    expect(historial.map((h) => [h.de, h.a, h.usuarioId])).toEqual([["reservado", "cancelado", null]]);
    expect(await estadoDeReserva(lineaId)).toBe("liberada");
    expect((await existenciaDelAccesorio())?.reservada).toBe(0);
    expect(await conciliar(db)).toEqual([]);
  });

  it("libera el equipo por unidad para que otro cliente lo compre", async () => {
    const { unidadId } = await pedidoConReserva({ creadoEn: horasAtras(60), porUnidad: true });
    await vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() });
    expect((await unidadPorId(unidadId))?.estado).toBe("disponible");
  });

  it("no toca pedidos dentro del plazo", async () => {
    const { pedidoId, lineaId } = await pedidoConReserva({ creadoEn: horasAtras(47) });
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() })).toBe(0);
    expect(await estadoDelPedido(pedidoId)).toBe("reservado");
    expect(await estadoDeReserva(lineaId)).toBe("activa");
  });

  it("no toca pedidos ya pagados, por viejos que sean", async () => {
    const { pedidoId, lineaId } = await pedidoConReserva({ estado: "pagado", creadoEn: horasAtras(500) });
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() })).toBe(0);
    expect(await estadoDelPedido(pedidoId)).toBe("pagado");
    expect(await estadoDeReserva(lineaId)).toBe("activa");
  });

  it("el plazo es configurable", async () => {
    const { pedidoId } = await pedidoConReserva({ creadoEn: horasAtras(3) });
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 4, ahora: new Date() })).toBe(0);
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 2, ahora: new Date() })).toBe(1);
    expect(await estadoDelPedido(pedidoId)).toBe("cancelado");
  });

  it("correrlo dos veces no libera dos veces", async () => {
    await pedidoConReserva({ creadoEn: horasAtras(49) });
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() })).toBe(1);
    expect(await vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() })).toBe(0);
    expect((await existenciaDelAccesorio())?.reservada).toBe(0);
    expect(await conciliar(db)).toEqual([]);
  });

  it("si el cliente paga justo cuando vence, el pedido queda pagado con su reserva o cancelado sin ella, nunca mezclado", async () => {
    const pedidos = await Promise.all(Array.from({ length: 20 }, () => pedidoConReserva({ creadoEn: horasAtras(49) })));
    await Promise.all([
      ...pedidos.map((p) => transicionar(p.pedidoId, "pagado")),
      vencerPedidosSinPagar(db, { horasParaPagar: 48, ahora: new Date() }),
    ]);
    for (const p of pedidos) {
      const estado = await estadoDelPedido(p.pedidoId);
      const reservaFinal = await estadoDeReserva(p.lineaId);
      expect(
        (estado === "pagado" && reservaFinal === "activa") || (estado === "cancelado" && reservaFinal === "liberada"),
        `${estado} / ${reservaFinal}`,
      ).toBe(true);
    }
    expect(await conciliar(db)).toEqual([]);
  });
});
