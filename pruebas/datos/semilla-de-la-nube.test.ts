import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { configuracionDemoEnLaNube } from "@/config/demo-en-la-nube";
import { comercio, pedido, producto, sucursal, usuario } from "@/datos/esquema";
import { cargarSemilla, totalDeProductosDePrueba } from "../../scripts/cargar-semilla";
import { conectarBasePrueba, limpiarBase } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();

beforeEach(async () => {
  await limpiarBase(db);
});
afterAll(async () => {
  await conexion.end();
});

describe("semilla de la demo en la nube", () => {
  it("carga el comercio ficticio completo sin rastro de la marca real", async () => {
    await cargarSemilla(db, configuracionDemoEnLaNube);

    const [comercios, sucursales, productos, pedidos, usuarios] = await Promise.all([
      db.select().from(comercio),
      db.select().from(sucursal),
      db.select({ id: producto.id }).from(producto),
      db.select({ id: pedido.id }).from(pedido),
      db.select({ id: usuario.id }).from(usuario),
    ]);
    expect(comercios).toHaveLength(1);
    expect(comercios[0]?.nombre).toBe("Casa Boreal");
    expect(JSON.stringify(comercios[0]).toLowerCase()).not.toContain("waps");
    expect(sucursales.map((s) => s.nombre).sort()).toEqual(configuracionDemoEnLaNube.sucursales.map((s) => s.nombre).sort());
    expect(productos).toHaveLength(totalDeProductosDePrueba);
    expect(pedidos.length).toBeGreaterThan(50);
    expect(usuarios.length).toBeGreaterThanOrEqual(3);
  });
});
