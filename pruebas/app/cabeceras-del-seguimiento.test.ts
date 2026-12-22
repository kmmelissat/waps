import { describe, expect, it } from "vitest";
import configuracion from "../../next.config";

describe("cabeceras HTTP del seguimiento de entregas", () => {
  it("manda Referrer-Policy no-referrer y Cache-Control no-store en la ruta con el token", async () => {
    const reglas = (await configuracion.headers?.()) ?? [];
    const regla = reglas.find((candidata) => candidata.source.startsWith("/entregas/seguimiento/"));
    expect(regla).toBeDefined();
    const valores = Object.fromEntries((regla?.headers ?? []).map((cabecera) => [cabecera.key.toLowerCase(), cabecera.value]));
    expect(valores["referrer-policy"]).toBe("no-referrer");
    expect(valores["cache-control"]).toBe("no-store");
  });
});
