import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { producto } from "@/datos/esquema";
import { conciliar } from "@/datos/inventario/conciliar";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido, type LineaSolicitada } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(60);
let e: Escenario;
let productos: readonly string[] = [];

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  const extras = await db
    .insert(producto)
    .values([
      { categoriaId: e.categoriaAccesoriosId, sku: "ACC-2", nombre: "Funda", precioCentavos: 700 },
      { categoriaId: e.categoriaAccesoriosId, sku: "ACC-3", nombre: "Vidrio", precioCentavos: 300 },
      { categoriaId: e.categoriaAccesoriosId, sku: "ACC-4", nombre: "Cargador", precioCentavos: 1500 },
    ])
    .returning({ id: producto.id });
  productos = [e.accesorioId, ...extras.map((fila) => fila.id)];
  for (const productoId of productos) {
    for (const sucursalId of [e.centroId, e.norteId]) {
      await registrarEntradaPorCantidad(db, {
        productoId,
        sucursalId,
        cantidad: cantidadPositiva(500),
        costoUnitarioCentavos: centavosNoNegativos(100),
      });
    }
  }
});
afterAll(async () => {
  await conexion.end();
});

function permutacion(indice: number): readonly string[] {
  const copia = [...productos];
  const resultado: string[] = [];
  let resto = indice;
  while (copia.length > 0) {
    const posicion = resto % copia.length;
    resto = Math.floor(resto / copia.length);
    resultado.push(...copia.splice(posicion, 1));
  }
  return resultado;
}

function lineasEnOrden(orden: readonly string[]): LineaSolicitada[] {
  return orden.map((productoId) => ({ tipo: "cantidad", productoId, cantidad: cantidadPositiva(1) }));
}

async function pedidoConLineas(orden: readonly string[], sucursalId: string) {
  const resultado = await crearPedido(db, {
    sucursalId,
    clienteNombre: "Cliente Uno",
    creadoPorId: e.usuarioId,
    lineas: lineasEnOrden(orden),
    ahora: new Date(),
  });
  if (!resultado.ok) throw new Error(`no se pudo crear el pedido: ${resultado.motivo}`);
  return resultado.pedidoId;
}

async function avanzarHasta(pedidoId: string, estados: readonly string[]) {
  for (const estado of estados) {
    const resultado = await cambiarEstadoDePedido(db, { id: pedidoId, a: estado, usuarioId: e.usuarioId, soloDesde: "cualquiera" });
    if (!resultado.ok) throw new Error(`no se pudo pasar a ${estado}: ${resultado.motivo}`);
  }
}

describe("pedidos con varias líneas en distinto orden no se bloquean al cancelarse o entregarse", () => {
  it("cancelar a la vez 24 pedidos con las mismas cuatro líneas en todos los órdenes", async () => {
    const pedidos = await Promise.all(Array.from({ length: 24 }, (_, i) => pedidoConLineas(permutacion(i), i % 2 === 0 ? e.centroId : e.norteId)));
    const resultados = await Promise.all(pedidos.map((id) => cambiarEstadoDePedido(db, { id, a: "cancelado", usuarioId: e.usuarioId, soloDesde: "cualquiera" })));
    expect(resultados.every((r) => r.ok)).toBe(true);
    expect(await conciliar(db)).toEqual([]);
  });

  it("entregar a la vez 24 pedidos con las mismas cuatro líneas en todos los órdenes", async () => {
    const pedidos = await Promise.all(Array.from({ length: 24 }, (_, i) => pedidoConLineas(permutacion(i), i % 2 === 0 ? e.centroId : e.norteId)));
    for (const id of pedidos) {
      await avanzarHasta(id, ["pagado", "preparado"]);
    }
    const resultados = await Promise.all(pedidos.map((id) => cambiarEstadoDePedido(db, { id, a: "entregado", usuarioId: e.usuarioId, soloDesde: "cualquiera" })));
    expect(resultados.every((r) => r.ok)).toBe(true);
    expect(await conciliar(db)).toEqual([]);
  });

  it("cancelar, entregar y crear pedidos a la vez sobre los mismos productos", async () => {
    const paraCancelar = await Promise.all(Array.from({ length: 12 }, (_, i) => pedidoConLineas(permutacion(i), e.centroId)));
    const paraEntregar = await Promise.all(Array.from({ length: 12 }, (_, i) => pedidoConLineas(permutacion(i + 12), e.centroId)));
    for (const id of paraEntregar) {
      await avanzarHasta(id, ["pagado", "preparado"]);
    }
    const resultados = await Promise.all([
      ...paraCancelar.map((id) => cambiarEstadoDePedido(db, { id, a: "cancelado", usuarioId: e.usuarioId, soloDesde: "cualquiera" })),
      ...paraEntregar.map((id) => cambiarEstadoDePedido(db, { id, a: "entregado", usuarioId: e.usuarioId, soloDesde: "cualquiera" })),
      ...Array.from({ length: 12 }, (_, i) => pedidoConLineas(permutacion(i * 2), e.centroId)),
    ]);
    expect(resultados.every((r) => typeof r === "string" || r.ok)).toBe(true);
    expect(await conciliar(db)).toEqual([]);
  });
});
