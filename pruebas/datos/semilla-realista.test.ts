import { sql as consulta } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { configuracionDemoEnLaNube } from "@/config/demo-en-la-nube";
import { ajustesDeQuiebresDelComercio } from "@/datos/comercio";
import { leerQuiebres, type FilaDeQuiebre } from "@/datos/inventario/quiebres";
import { direccionesPorSucursalDePrueba } from "../../scripts/datos-de-prueba";
import { cargarSemilla } from "../../scripts/cargar-semilla";
import { conectarBasePrueba, limpiarBase } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();

let filas: readonly FilaDeQuiebre[] = [];

beforeAll(async () => {
  await limpiarBase(db);
  await cargarSemilla(db, configuracionDemoEnLaNube);
  filas = await leerQuiebres(db, { sucursalesIds: "todas", ahora: new Date(), ajustes: await ajustesDeQuiebresDelComercio(db) });
}, 120_000);
afterAll(async () => {
  await conexion.end();
});

describe("semilla con aspecto de tienda real", () => {
  it("casi todos los productos tienen ventas recientes en alguna sucursal", () => {
    const productos = new Set(filas.map((fila) => fila.productoId));
    const conVentas = new Set(filas.filter((fila) => fila.unidadesVendidas > 0).map((fila) => fila.productoId));
    expect(conVentas.size / productos.size).toBeGreaterThanOrEqual(0.85);
  });

  it("casi todas las filas de producto y sucursal tienen historial suficiente", () => {
    const sinHistorial = filas.filter((fila) => fila.evaluacion.estado === "sin_historial").length;
    expect(sinHistorial / filas.length).toBeLessThanOrEqual(0.05);
  });

  it("los agotados y los apuros son una minoría, no la tienda entera", () => {
    const quebrados = filas.filter((fila) => fila.evaluacion.estado === "quebrado").length;
    const apuros = filas.filter((fila) => ["quebrado", "reponer_ya"].includes(fila.evaluacion.estado)).length;
    expect(quebrados / filas.length).toBeLessThanOrEqual(0.1);
    expect(quebrados).toBeGreaterThan(0);
    expect(apuros / filas.length).toBeLessThanOrEqual(0.3);
  });

  it("las existencias guardan proporción con lo que se vende: la mayoría alcanza para más de dos semanas", () => {
    const conVentas = filas.filter((fila) => fila.unidadesVendidas > 0);
    const alcanzan = conVentas.filter((fila) => (fila.evaluacion.diasQueAlcanza ?? 0) >= 14).length;
    expect(alcanzan / conVentas.length).toBeGreaterThanOrEqual(0.5);
    const sobrestock = conVentas.filter((fila) => (fila.evaluacion.diasQueAlcanza ?? 0) > 365).length;
    expect(sobrestock / conVentas.length).toBeLessThanOrEqual(0.05);
  });

  it("los clientes de los pedidos casi no se repiten", async () => {
    const [fila] = await db.execute<{ total: number; distintos: number }>(consulta`select count(*)::int as total, count(distinct cliente_nombre)::int as distintos from pedido`);
    const total = fila?.total ?? 0;
    expect(total).toBeGreaterThan(100);
    expect((fila?.distintos ?? 0) / total).toBeGreaterThanOrEqual(0.9);
  });

  it("cada entrega va a una dirección de la zona de la sucursal que vendió", async () => {
    const entregas = await db.execute<{ direccion: string; codigo: string }>(
      consulta`select e.direccion, s.codigo from entrega e join pedido p on p.id = e.pedido_id join sucursal s on s.id = p.sucursal_id`,
    );
    expect(entregas.length).toBeGreaterThan(5);
    for (const entrega of entregas) {
      expect(direccionesPorSucursalDePrueba[entrega.codigo] ?? []).toContain(entrega.direccion);
    }
  });

  it("hay direcciones para todas las sucursales de la configuración", () => {
    for (const { codigo } of configuracionDemoEnLaNube.sucursales) {
      expect((direccionesPorSucursalDePrueba[codigo] ?? []).length).toBeGreaterThanOrEqual(3);
    }
  });
});
