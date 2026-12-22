import { describe, expect, it } from "vitest";
import { GET } from "@/app/sw.js/route";
import { rutaSinConexion } from "@/config/sin-conexion";

describe("service worker", () => {
  it("se sirve como javascript sin caché y con alcance a toda la app", () => {
    const respuesta = GET();
    expect(respuesta.headers.get("Content-Type")).toContain("javascript");
    expect(respuesta.headers.get("Cache-Control")).toContain("no-cache");
    expect(respuesta.headers.get("Service-Worker-Allowed")).toBe("/");
  });

  it("solo guarda la pantalla sin conexión y los archivos estáticos", async () => {
    const guion = await GET().text();
    expect(guion).toContain(rutaSinConexion);
    expect(guion.match(/almacen\.(add|put)\(/g)).toHaveLength(2);
    expect(guion).toContain('pedido.method !== "GET"');
    expect(guion).toContain("/_next/static/");
    expect(guion).not.toMatch(/\/api\/|\/pedidos|\/entregas|\/tienda/);
  });
});
