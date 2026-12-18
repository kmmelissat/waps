import { describe, expect, it } from "vitest";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { esquemaConfiguracionComercio, marcaNeutra } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { colorDeFondoDeLaTienda, colorDeTexto, contraste, contrasteMinimo, variablesDeMarca } from "@/dominio/marca";

describe("marca del comercio", () => {
  it("el contraste del negro sobre blanco es 21 a 1", () => {
    expect(contraste("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });

  it("el texto blanco sobre el verde provisional no llega a 4.5 y el oscuro sí", () => {
    expect(contraste("#5CBA90", "#FFFFFF")).toBeLessThan(contrasteMinimo);
    expect(contraste("#5CBA90", "#1C1C1E")).toBeGreaterThanOrEqual(contrasteMinimo);
  });

  it.each([
    ["la tienda de ejemplo", configuracionTiendaCelulares.marca],
    ["el comercio ficticio", configuracionComercioFicticio.marca],
    ["la marca neutra", marcaNeutra],
  ])("%s cumple 4.5 a 1 entre el color principal y su texto", (_nombre, marca) => {
    expect(contraste(marca.colorPrimario, marca.textoSobrePrimario)).toBeGreaterThanOrEqual(contrasteMinimo);
  });

  it.each([
    ["la tienda de ejemplo", configuracionTiendaCelulares.marca],
    ["el comercio ficticio", configuracionComercioFicticio.marca],
    ["la marca neutra", marcaNeutra],
  ])("%s: el texto oscuro se lee sobre su color de acento y sobre el fondo de la tienda", (_nombre, marca) => {
    expect(contraste(marca.colorAcento, colorDeTexto)).toBeGreaterThanOrEqual(contrasteMinimo);
    expect(contraste(colorDeFondoDeLaTienda, colorDeTexto)).toBeGreaterThanOrEqual(contrasteMinimo);
  });

  it("una configuración con un acento donde el texto no se lee, no carga", () => {
    const mala = { ...configuracionTiendaCelulares, marca: { ...configuracionTiendaCelulares.marca, colorAcento: "#1C68FC" } };
    expect(esquemaConfiguracionComercio.safeParse(mala).success).toBe(false);
  });

  it("una configuración cuyo texto sobre el color principal no cumple, no carga", () => {
    const mala = { ...configuracionTiendaCelulares, marca: { ...configuracionTiendaCelulares.marca, textoSobrePrimario: "#FFFFFF" } };
    expect(esquemaConfiguracionComercio.safeParse(mala).success).toBe(false);
  });

  it("las dos configuraciones tienen marca distinta", () => {
    expect(configuracionComercioFicticio.marca.colorPrimario).not.toBe(configuracionTiendaCelulares.marca.colorPrimario);
    expect(configuracionComercioFicticio.marca.nombreVisible).not.toBe(configuracionTiendaCelulares.marca.nombreVisible);
  });

  it("traduce la marca a variables de estilo", () => {
    expect(variablesDeMarca(configuracionTiendaCelulares.marca)).toEqual({
      "--primary": "#5CBA90",
      "--primary-foreground": "#1C1C1E",
      "--marca-acento": "#FCEFB6",
    });
  });
});
