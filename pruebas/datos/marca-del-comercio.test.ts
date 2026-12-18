import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { textosNeutrosDeLaTienda, type ConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio } from "@/datos/esquema";
import { conectarBasePrueba, limpiarBase } from "../ayudas/base";

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(null) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { marcaDelComercio, contactosDelComercio } = await import("@/servidor/acciones/panel");
const { portadaDeLaTienda } = await import("@/servidor/acciones/tienda");
const { db, sql: conexion } = conectarBasePrueba();

beforeEach(async () => {
  await limpiarBase(db);
});
afterAll(async () => {
  await conexion.end();
});

async function guardar(configuracion: ConfiguracionComercio) {
  await db.insert(comercio).values({
    nombre: configuracion.nombre,
    moneda: configuracion.moneda,
    localidad: configuracion.localidad,
    zonaHoraria: configuracion.zonaHoraria,
    configuracion,
  });
}

describe("la tienda pública lee la marca de la configuración del comercio, sin sesión", () => {
  it.each([
    ["la tienda de ejemplo", configuracionTiendaCelulares],
    ["el comercio ficticio", configuracionComercioFicticio],
  ] as const)("%s", async (_nombre, configuracion) => {
    await guardar(configuracion);
    const marca = await marcaDelComercio({});
    expect(marca.ok).toBe(true);
    if (!marca.ok) return;
    expect(marca.datos.nombreVisible).toBe(configuracion.marca.nombreVisible);
    expect(marca.datos.logoTexto).toBe(configuracion.marca.logoTexto);
    expect(marca.datos.variables["--primary"]).toBe(configuracion.marca.colorPrimario);
    expect(marca.datos.variables["--primary-foreground"]).toBe(configuracion.marca.textoSobrePrimario);
    const contactos = await contactosDelComercio({});
    expect(contactos.ok && contactos.datos).toEqual(configuracion.contactos);
  });

  it("sin configuración guardada usa la marca neutra y no la de ningún comercio", async () => {
    const marca = await marcaDelComercio({});
    expect(marca.ok && marca.datos.nombreVisible).toBe("Comercio");
  });

  it.each([
    ["la tienda de ejemplo", configuracionTiendaCelulares],
    ["el comercio ficticio", configuracionComercioFicticio],
  ] as const)("la portada de %s sale de su configuración y son textos distintos", async (_nombre, configuracion) => {
    await guardar(configuracion);
    const portada = await portadaDeLaTienda({});
    expect(portada.ok && portada.datos).toEqual({ titulo: configuracion.tienda.titulo, subtitulo: configuracion.tienda.subtitulo });
    expect(configuracionTiendaCelulares.tienda).not.toEqual(configuracionComercioFicticio.tienda);
  });

  it("sin configuración guardada la portada es neutra", async () => {
    const portada = await portadaDeLaTienda({});
    expect(portada.ok && portada.datos).toEqual(textosNeutrosDeLaTienda);
  });
});
