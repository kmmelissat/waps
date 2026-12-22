import { describe, expect, it } from "vitest";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { esquemaConfiguracionComercio, marcaNeutra } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { paleta } from "@/app/_componentes/paleta";
import { colorDeFondoDeLaTienda, colorDeFondoDelPanel, colorDeTexto, contraste, contrasteMinimo, variablesDeMarca } from "@/dominio/marca";

describe("marca del comercio", () => {
  it("el contraste del negro sobre blanco es 21 a 1", () => {
    expect(contraste("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });

  it("el texto blanco sobre el morado de Waps llega a 4.5 y el oscuro sobre el amarillo de acento también", () => {
    expect(contraste("#5A35CD", "#FFFFFF")).toBeGreaterThanOrEqual(contrasteMinimo);
    expect(contraste("#FFD84D", "#1C1C1E")).toBeGreaterThanOrEqual(contrasteMinimo);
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

  it.each([
    ["la tienda de ejemplo", configuracionTiendaCelulares.marca],
    ["el comercio ficticio", configuracionComercioFicticio.marca],
    ["la marca neutra", marcaNeutra],
  ])("%s: su color de enlace se lee sobre el fondo de la tienda y sobre el del panel", (_nombre, marca) => {
    expect(contraste(marca.colorDeEnlace, colorDeFondoDeLaTienda)).toBeGreaterThanOrEqual(contrasteMinimo);
    expect(contraste(marca.colorDeEnlace, colorDeFondoDelPanel)).toBeGreaterThanOrEqual(contrasteMinimo);
  });

  it("una configuración con un enlace que no se lee sobre el panel, no carga", () => {
    const mala = { ...configuracionTiendaCelulares, marca: { ...configuracionTiendaCelulares.marca, colorDeEnlace: "#7AA7FF" } };
    expect(esquemaConfiguracionComercio.safeParse(mala).success).toBe(false);
  });

  it("una marca guardada sin color de enlace carga con el de la marca neutra", () => {
    const { colorDeEnlace, ...sinEnlace } = configuracionTiendaCelulares.marca;
    expect(colorDeEnlace).toBeDefined();
    const leida = esquemaConfiguracionComercio.safeParse({ ...configuracionTiendaCelulares, marca: sinEnlace });
    expect(leida.success && leida.data.marca.colorDeEnlace).toBe(marcaNeutra.colorDeEnlace);
  });

  it("el fondo del panel de la paleta es el que se usa para medir el contraste", () => {
    expect(paleta.lienzo.toLowerCase()).toContain(colorDeFondoDelPanel.toLowerCase());
  });

  it("una configuración con un acento donde el texto no se lee, no carga", () => {
    const mala = { ...configuracionTiendaCelulares, marca: { ...configuracionTiendaCelulares.marca, colorAcento: "#1C68FC" } };
    expect(esquemaConfiguracionComercio.safeParse(mala).success).toBe(false);
  });

  it("una configuración cuyo texto sobre el color principal no cumple, no carga", () => {
    const mala = { ...configuracionTiendaCelulares, marca: { ...configuracionTiendaCelulares.marca, textoSobrePrimario: "#1C1C1E" } };
    expect(esquemaConfiguracionComercio.safeParse(mala).success).toBe(false);
  });

  it("las dos configuraciones tienen marca distinta", () => {
    expect(configuracionComercioFicticio.marca.colorPrimario).not.toBe(configuracionTiendaCelulares.marca.colorPrimario);
    expect(configuracionComercioFicticio.marca.nombreVisible).not.toBe(configuracionTiendaCelulares.marca.nombreVisible);
  });

  it("traduce la marca a variables de estilo", () => {
    expect(variablesDeMarca(configuracionTiendaCelulares.marca)).toEqual({
      "--primary": "#5A35CD",
      "--primary-foreground": "#FFFFFF",
      "--marca-acento": "#FFD84D",
      "--marca-enlace": configuracionTiendaCelulares.marca.colorDeEnlace,
    });
  });
});
