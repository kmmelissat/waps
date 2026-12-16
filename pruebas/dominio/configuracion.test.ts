import { describe, expect, it } from "vitest";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";

function variante(cambios: Record<string, unknown>) {
  return esquemaConfiguracionComercio.safeParse({ ...configuracionTiendaCelulares, ...cambios });
}

describe("configuración del comercio", () => {
  it("la tienda de celulares de ejemplo es válida", () => {
    expect(esquemaConfiguracionComercio.safeParse(configuracionTiendaCelulares).success).toBe(true);
  });

  it("rechaza sucursales repetidas", () => {
    const sucursal = configuracionTiendaCelulares.sucursales[0];
    expect(variante({ sucursales: [sucursal, sucursal] }).success).toBe(false);
  });

  it("rechaza categorías por unidad sin identificador", () => {
    expect(variante({ categorias: [{ codigo: "equipos", nombre: "Equipos", rastreo: "por_unidad", campos: [] }] }).success).toBe(false);
  });

  it("rechaza un diagrama de estados con huérfanos", () => {
    expect(variante({ estadosDePedido: { inicial: "a", transiciones: { a: [], b: [] } } }).success).toBe(false);
  });

  it("rechaza moneda distinta de USD", () => {
    expect(variante({ moneda: "MXN" }).success).toBe(false);
  });
});
