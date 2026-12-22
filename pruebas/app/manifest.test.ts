import { describe, expect, it, vi } from "vitest";

const marca = vi.hoisted(() => ({ actual: { ok: true, datos: { nombreVisible: "Casa Boreal", colorPrimario: "#112233", textoSobrePrimario: "#FFFFFF" } } }));

vi.mock("@/servidor/acciones/panel", () => ({ marcaDelComercio: () => Promise.resolve(marca.actual) }));

const { default: manifest } = await import("@/app/manifest");
const { GET } = await import("@/app/icon/[tamano]/route");

describe("manifest de la app instalable", () => {
  it("toma el nombre y el color de la configuración del comercio", async () => {
    const resultado = await manifest();
    expect(resultado.name).toBe("Casa Boreal");
    expect(resultado.theme_color).toBe("#112233");
    expect(resultado.display).toBe("standalone");
    expect(resultado.start_url).toBe("/");
  });

  it("declara íconos de 192 y 512 px, normales y maskable", async () => {
    const iconos = (await manifest()).icons ?? [];
    expect(iconos.map((icono) => `${icono.sizes}:${icono.purpose}`).sort()).toEqual(["192x192:any", "192x192:maskable", "512x512:any", "512x512:maskable"]);
  });

  it("usa la marca neutra si la marca no se puede leer", async () => {
    marca.actual = { ok: false, datos: { nombreVisible: "x", colorPrimario: "#000000", textoSobrePrimario: "#FFFFFF" } };
    expect((await manifest()).name).toBe("Comercio");
    marca.actual = { ok: true, datos: { nombreVisible: "Casa Boreal", colorPrimario: "#112233", textoSobrePrimario: "#FFFFFF" } };
  });
});

describe("ícono de la app", () => {
  it.each(["192", "512"])("entrega un PNG de %s px", async (tamano) => {
    const respuesta = await GET(new Request("http://localhost/icon"), { params: Promise.resolve({ tamano }) });
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("content-type")).toBe("image/png");
    expect((await respuesta.arrayBuffer()).byteLength).toBeGreaterThan(100);
  });

  it("responde 404 con un tamaño que no existe", async () => {
    const respuesta = await GET(new Request("http://localhost/icon"), { params: Promise.resolve({ tamano: "64" }) });
    expect(respuesta.status).toBe(404);
  });
});
