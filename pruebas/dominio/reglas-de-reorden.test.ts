import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { resolverReglaDeReorden } from "@/dominio/reglas-de-reorden";

const porDefecto = { diasDeEntregaProveedor: 7, reserva: 2 };

describe("qué regla de reorden gana", () => {
  it("la del producto gana sobre todo lo demás", () => {
    const regla = resolverReglaDeReorden({
      delProducto: { diasDeEntregaProveedor: 3, reserva: 1 },
      deLaCategoria: { diasDeEntregaProveedor: 10, reserva: 5 },
      diasDelProveedor: 15,
      porDefecto,
    });
    expect(regla).toEqual({ diasDeEntregaProveedor: 3, reserva: 1, origen: "producto" });
  });

  it("sin la del producto gana la de la categoría", () => {
    const regla = resolverReglaDeReorden({ delProducto: null, deLaCategoria: { diasDeEntregaProveedor: 10, reserva: 5 }, diasDelProveedor: 15, porDefecto });
    expect(regla).toEqual({ diasDeEntregaProveedor: 10, reserva: 5, origen: "categoria" });
  });

  it("sin reglas usa los días del proveedor y la reserva por defecto", () => {
    const regla = resolverReglaDeReorden({ delProducto: null, deLaCategoria: null, diasDelProveedor: 15, porDefecto });
    expect(regla).toEqual({ diasDeEntregaProveedor: 15, reserva: 2, origen: "proveedor" });
  });

  it("sin reglas ni proveedor usa todo por defecto", () => {
    const regla = resolverReglaDeReorden({ delProducto: null, deLaCategoria: null, diasDelProveedor: null, porDefecto });
    expect(regla).toEqual({ diasDeEntregaProveedor: 7, reserva: 2, origen: "defecto" });
  });

  it("siempre devuelve días positivos y reserva sin negativos, de donde salga", () => {
    const regla = fc.record({ diasDeEntregaProveedor: fc.integer({ min: 1, max: 90 }), reserva: fc.integer({ min: 0, max: 50 }) });
    fc.assert(
      fc.property(fc.option(regla, { nil: null }), fc.option(regla, { nil: null }), fc.option(fc.integer({ min: 1, max: 90 }), { nil: null }), (delProducto, deLaCategoria, diasDelProveedor) => {
        const resultado = resolverReglaDeReorden({ delProducto, deLaCategoria, diasDelProveedor, porDefecto });
        expect(resultado.diasDeEntregaProveedor).toBeGreaterThan(0);
        expect(resultado.reserva).toBeGreaterThanOrEqual(0);
      }),
    );
  });
});

describe("configuración de la ventana y la cobertura", () => {
  it("trae 28 días de ventana y 14 de cobertura si no se dice otra cosa", () => {
    const configuracion = esquemaConfiguracionComercio.parse({ ...configuracionTiendaCelulares, reorden: { diasEntregaProveedorPorDefecto: 7, reservaPorDefecto: 2 } });
    expect(configuracion.reorden).toMatchObject({ diasDeVentana: 28, diasDeCobertura: 14 });
  });

  it("el comercio ficticio usa otros valores, para probar que no están escritos en el código", () => {
    expect(configuracionComercioFicticio.reorden.diasDeVentana).not.toBe(configuracionTiendaCelulares.reorden.diasDeVentana);
    expect(configuracionComercioFicticio.reorden.diasDeCobertura).not.toBe(configuracionTiendaCelulares.reorden.diasDeCobertura);
  });

  it("rechaza una ventana o una cobertura que no sean enteros razonables", () => {
    const con = (reorden: Record<string, unknown>) => esquemaConfiguracionComercio.safeParse({ ...configuracionTiendaCelulares, reorden: { ...configuracionTiendaCelulares.reorden, ...reorden } }).success;
    expect(con({ diasDeVentana: 0 })).toBe(false);
    expect(con({ diasDeVentana: 400 })).toBe(false);
    expect(con({ diasDeVentana: 7.5 })).toBe(false);
    expect(con({ diasDeCobertura: -1 })).toBe(false);
    expect(con({ diasDeCobertura: 0 })).toBe(true);
  });
});
