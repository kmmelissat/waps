import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio, existencia, pedido, pedidoLinea, producto, reserva, transicionDeEstado, unidad } from "@/datos/esquema";
import { conciliar } from "@/datos/inventario/conciliar";
import { consultarExistencias } from "@/datos/inventario/consultas";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { listarPedidos, obtenerPedido } from "@/datos/pedidos/consultas";
import { crearPedido, type LineaSolicitada } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, idDeUnidad, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(60);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

const horasAtras = (horas: number) => new Date(Date.now() - horas * 3_600_000);

async function stock(productoId: string, sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, {
    productoId,
    sucursalId,
    cantidad: cantidadPositiva(cantidad),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
}

function equipoEn(sucursalId: string) {
  return idDeUnidad(
    registrarEntradaDeUnidad(db, {
      productoId: e.equipoId,
      sucursalId,
      identificador: identificadorUnico(),
      condicion: "nuevo",
      costoCentavos: centavosNoNegativos(15000),
    }),
  );
}

function accesorios(productoId: string, cantidad: number): LineaSolicitada {
  return { tipo: "cantidad", productoId, cantidad: cantidadPositiva(cantidad) };
}

function pedir(lineas: readonly LineaSolicitada[], opciones: { sucursalId?: string; ahora?: Date } = {}) {
  return crearPedido(db, {
    sucursalId: opciones.sucursalId ?? e.centroId,
    clienteNombre: "Cliente Uno",
    creadoPorId: e.usuarioId,
    lineas,
    ahora: opciones.ahora ?? new Date(),
  });
}

async function pedirOk(lineas: readonly LineaSolicitada[], opciones: { sucursalId?: string; ahora?: Date } = {}) {
  const resultado = await pedir(lineas, opciones);
  if (!resultado.ok) throw new Error(`no se pudo crear el pedido: ${resultado.motivo}`);
  return resultado;
}

async function envejecer(pedidoId: string, horas: number) {
  await db.update(pedido).set({ creadoEn: horasAtras(horas) }).where(eq(pedido.id, pedidoId));
}

async function existenciaDe(productoId: string, sucursalId: string) {
  const filas = await db.select().from(existencia).where(eq(existencia.productoId, productoId));
  return filas.find((fila) => fila.sucursalId === sucursalId);
}

async function cuenta(tabla: typeof pedido | typeof pedidoLinea | typeof reserva | typeof transicionDeEstado) {
  return (await db.select().from(tabla)).length;
}

async function estadoDe(pedidoId: string) {
  const [fila] = await db.select().from(pedido).where(eq(pedido.id, pedidoId));
  return fila?.estado;
}

describe("crear un pedido", () => {
  it("toma precios y costos del catálogo, reserva todo y deja el historial", async () => {
    await stock(e.accesorioId, e.centroId, 10);
    const equipoId = await equipoEn(e.centroId);
    const creado = await pedirOk([accesorios(e.accesorioId, 2), { tipo: "unidad", unidadId: equipoId }]);

    expect(creado.codigo).toMatch(/^P-[2-9A-HJ-NP-Z]{6}$/);
    const detalle = await obtenerPedido(db, { pedidoId: creado.pedidoId, alcance: "todas", ahora: new Date() });
    expect(detalle?.estado).toBe("reservado");
    expect(detalle?.cantidadDeLineas).toBe(2);
    expect(detalle?.total).toBe(2 * 500 + 20000);
    expect(detalle?.lineas.map((linea) => [linea.sku, linea.cantidad, linea.subtotal])).toEqual([
      ["ACC-1", 2, 1000],
      ["EQ-1", 1, 20000],
    ]);
    expect(detalle?.lineas.find((linea) => linea.sku === "EQ-1")?.identificador).not.toBeNull();
    expect(detalle?.historial.map((cambio) => [cambio.de, cambio.a])).toEqual([[null, "reservado"]]);

    const costos = await db.select().from(pedidoLinea).where(eq(pedidoLinea.pedidoId, creado.pedidoId));
    expect(costos.map((linea) => linea.costoCentavos).sort((a, b) => a - b)).toEqual([100, 15000]);
    expect((await existenciaDe(e.accesorioId, e.centroId))?.reservada).toBe(2);
    expect((await db.select().from(unidad).where(eq(unidad.id, equipoId)))[0]?.estado).toBe("reservada");
    expect((await db.select().from(reserva)).filter((r) => r.estado === "activa")).toHaveLength(2);
    expect(await conciliar(db)).toEqual([]);
  });

  it("rechaza un pedido vacío, un producto que no existe o inactivo y una línea mal planteada", async () => {
    await stock(e.accesorioId, e.centroId, 5);
    const lejana = await equipoEn(e.norteId);
    expect(await pedir([])).toEqual({ ok: false, motivo: "pedido_vacio" });
    expect(await pedir([accesorios(randomUUID(), 1)])).toEqual({ ok: false, motivo: "no_encontrado" });
    expect(await pedir([accesorios(e.equipoId, 1)])).toEqual({ ok: false, motivo: "linea_invalida" });
    expect(await pedir([{ tipo: "unidad", unidadId: lejana }])).toEqual({ ok: false, motivo: "no_disponible" });
    expect(await pedir([{ tipo: "unidad", unidadId: randomUUID() }])).toEqual({ ok: false, motivo: "no_encontrado" });
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.accesorioId));
    expect(await pedir([accesorios(e.accesorioId, 1)])).toEqual({ ok: false, motivo: "no_encontrado" });
    expect(await cuenta(pedido)).toBe(0);
  });

  it("si una línea falla, no queda nada creado", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    const equipoId = await equipoEn(e.centroId);
    const resultado = await pedir([{ tipo: "unidad", unidadId: equipoId }, accesorios(e.accesorioId, 2), accesorios(e.accesorioId, 2)]);
    expect(resultado).toEqual({ ok: false, motivo: "sin_stock" });
    expect(await cuenta(pedido)).toBe(0);
    expect(await cuenta(pedidoLinea)).toBe(0);
    expect(await cuenta(reserva)).toBe(0);
    expect(await cuenta(transicionDeEstado)).toBe(0);
    expect((await existenciaDe(e.accesorioId, e.centroId))?.reservada).toBe(0);
    expect((await db.select().from(unidad).where(eq(unidad.id, equipoId)))[0]?.estado).toBe("disponible");
    expect(await conciliar(db)).toEqual([]);
  });

  it("50 pedidos simultáneos por el mismo equipo: gana exactamente uno", async () => {
    const equipoId = await equipoEn(e.centroId);
    const resultados = await Promise.all(Array.from({ length: 50 }, () => pedir([{ tipo: "unidad", unidadId: equipoId }])));
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.filter((r) => !r.ok && r.motivo === "no_disponible")).toHaveLength(49);
    expect(await cuenta(pedido)).toBe(1);
    expect(await cuenta(reserva)).toBe(1);
    expect(await conciliar(db)).toEqual([]);
  });

  it("40 pedidos simultáneos por 10 accesorios: ganan exactamente 10", async () => {
    await stock(e.accesorioId, e.centroId, 10);
    const resultados = await Promise.all(Array.from({ length: 40 }, () => pedir([accesorios(e.accesorioId, 1)])));
    expect(resultados.filter((r) => r.ok)).toHaveLength(10);
    expect((await existenciaDe(e.accesorioId, e.centroId))?.reservada).toBe(10);
    expect(await cuenta(pedido)).toBe(10);
    expect(await conciliar(db)).toEqual([]);
  });

  it("pedidos simultáneos con las mismas líneas en orden opuesto no se bloquean entre sí", async () => {
    const [segundo] = await db
      .insert(producto)
      .values({ categoriaId: e.categoriaAccesoriosId, sku: "ACC-2", nombre: "Funda", precioCentavos: 300 })
      .returning({ id: producto.id });
    if (!segundo) throw new Error("sin producto");
    await stock(e.accesorioId, e.centroId, 20);
    await stock(segundo.id, e.centroId, 20);
    const resultados = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        pedir(i % 2 === 0 ? [accesorios(e.accesorioId, 1), accesorios(segundo.id, 1)] : [accesorios(segundo.id, 1), accesorios(e.accesorioId, 1)]),
      ),
    );
    expect(resultados.filter((r) => r.ok)).toHaveLength(20);
    const filas = await db.select().from(existencia);
    expect(filas.map((fila) => fila.reservada)).toEqual([20, 20]);
    expect(await conciliar(db)).toEqual([]);
  });
});

describe("un pedido vencido no bloquea una compra nueva", () => {
  it("accesorios: lo apartado por un pedido vencido vuelve a estar a la venta", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const viejo = await pedirOk([accesorios(e.accesorioId, 1)]);
    await envejecer(viejo.pedidoId, 49);
    const nuevo = await pedirOk([accesorios(e.accesorioId, 1)]);
    expect(await estadoDe(viejo.pedidoId)).toBe("cancelado");
    expect(await estadoDe(nuevo.pedidoId)).toBe("reservado");
    expect((await existenciaDe(e.accesorioId, e.centroId))?.reservada).toBe(1);
    expect((await db.select().from(reserva)).map((r) => r.estado).sort()).toEqual(["activa", "liberada"]);
    expect(await conciliar(db)).toEqual([]);
  });

  it("equipos: el equipo del pedido vencido se vende a otro cliente", async () => {
    const equipoId = await equipoEn(e.centroId);
    const viejo = await pedirOk([{ tipo: "unidad", unidadId: equipoId }]);
    await envejecer(viejo.pedidoId, 60);
    const nuevo = await pedirOk([{ tipo: "unidad", unidadId: equipoId }]);
    expect(await estadoDe(viejo.pedidoId)).toBe("cancelado");
    expect(await estadoDe(nuevo.pedidoId)).toBe("reservado");
    expect(await conciliar(db)).toEqual([]);
  });

  it("dentro del plazo sí bloquea: el pedido de 47 horas conserva su reserva", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const reciente = await pedirOk([accesorios(e.accesorioId, 1)]);
    await envejecer(reciente.pedidoId, 47);
    expect(await pedir([accesorios(e.accesorioId, 1)])).toEqual({ ok: false, motivo: "sin_stock" });
    expect(await estadoDe(reciente.pedidoId)).toBe("reservado");
  });

  it("un pedido ya pagado no vence por viejo que sea", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const pagado = await pedirOk([accesorios(e.accesorioId, 1)]);
    await cambiarEstadoDePedido(db, { id: pagado.pedidoId, a: "pagado", usuarioId: e.usuarioId, soloDesde: "cualquiera" });
    await envejecer(pagado.pedidoId, 500);
    expect(await pedir([accesorios(e.accesorioId, 1)])).toEqual({ ok: false, motivo: "sin_stock" });
    expect(await estadoDe(pagado.pedidoId)).toBe("pagado");
  });

  it("el plazo sale de la configuración guardada del comercio", async () => {
    await db.insert(comercio).values({
      nombre: "Tienda Ejemplo",
      moneda: "USD",
      localidad: "es-SV",
      zonaHoraria: "America/El_Salvador",
      configuracion: { ...configuracionTiendaCelulares, reservas: { horasParaPagar: 2 } },
    });
    await stock(e.accesorioId, e.centroId, 1);
    const viejo = await pedirOk([accesorios(e.accesorioId, 1)]);
    await envejecer(viejo.pedidoId, 3);
    expect((await pedir([accesorios(e.accesorioId, 1)])).ok).toBe(true);
    expect(await estadoDe(viejo.pedidoId)).toBe("cancelado");
  });

  it("usa la fecha que recibe, no el reloj", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const viejo = await pedirOk([accesorios(e.accesorioId, 1)]);
    const dentroDeDosDias = new Date(Date.now() + 50 * 3_600_000);
    expect((await pedir([accesorios(e.accesorioId, 1)], { ahora: dentroDeDosDias })).ok).toBe(true);
    expect(await estadoDe(viejo.pedidoId)).toBe("cancelado");
  });
});

describe("el vencimiento corre antes de consultar", () => {
  it("una lista de sucursales vacía no devuelve filas ni falla", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    expect(await consultarExistencias(db, [], new Date())).toEqual([]);
  });

  it("al calcular la disponibilidad", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const viejo = await pedirOk([accesorios(e.accesorioId, 1)]);
    await envejecer(viejo.pedidoId, 49);
    const filas = await consultarExistencias(db, [e.centroId], new Date());
    const cable = filas.find((fila) => fila.sku === "ACC-1");
    expect(cable?.disponible).toBe(1);
    expect(cable?.reservada).toBe(0);
  });

  it("al listar pedidos", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const viejo = await pedirOk([accesorios(e.accesorioId, 1)]);
    await envejecer(viejo.pedidoId, 49);
    const lista = await listarPedidos(db, { alcance: "todas", ahora: new Date() });
    expect(lista.map((fila) => fila.estado)).toEqual(["cancelado"]);
  });

  it("al abrir un pedido", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const viejo = await pedirOk([accesorios(e.accesorioId, 1)]);
    await envejecer(viejo.pedidoId, 49);
    const detalle = await obtenerPedido(db, { pedidoId: viejo.pedidoId, alcance: "todas", ahora: new Date() });
    expect(detalle?.estado).toBe("cancelado");
    expect(detalle?.historial.map((cambio) => [cambio.de, cambio.a, cambio.usuarioId])).toEqual([
      [null, "reservado", e.usuarioId],
      ["reservado", "cancelado", null],
    ]);
  });
});

describe("listar y ver pedidos según el alcance", () => {
  it("cada sucursal ve solo lo suyo y el total lo calcula el código", async () => {
    await stock(e.accesorioId, e.centroId, 10);
    await stock(e.accesorioId, e.norteId, 10);
    const delCentro = await pedirOk([accesorios(e.accesorioId, 3)]);
    const delNorte = await pedirOk([accesorios(e.accesorioId, 1)], { sucursalId: e.norteId });
    const ahora = new Date();

    const centro = await listarPedidos(db, { alcance: [e.centroId], ahora });
    expect(centro.map((fila) => [fila.id, fila.total])).toEqual([[delCentro.pedidoId, 1500]]);
    expect((await listarPedidos(db, { alcance: "todas", ahora })).map((fila) => fila.id).sort()).toEqual(
      [delCentro.pedidoId, delNorte.pedidoId].sort(),
    );
    expect(await listarPedidos(db, { alcance: [], ahora })).toEqual([]);
    expect(await listarPedidos(db, { alcance: "todas", estado: "pagado", ahora })).toEqual([]);

    expect(await obtenerPedido(db, { pedidoId: delNorte.pedidoId, alcance: [e.centroId], ahora })).toBeNull();
    expect(await obtenerPedido(db, { pedidoId: delNorte.pedidoId, alcance: [], ahora })).toBeNull();
    expect((await obtenerPedido(db, { pedidoId: delNorte.pedidoId, alcance: [e.norteId], ahora }))?.codigo).toBe(delNorte.codigo);
  });
});
