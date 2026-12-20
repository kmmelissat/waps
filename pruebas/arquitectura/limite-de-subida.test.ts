import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cargaPorDefecto } from "@/config/esquema-comercio";

const margenDeMultipart = 20 * 1024;

describe("límite de subida de archivos", () => {
  it("Next acepta un cuerpo más grande que el archivo máximo de la carga, con margen para el formulario", () => {
    const texto = readFileSync("next.config.ts", "utf8");
    const limite = /bodySizeLimit:\s*"(\d+)mb"/.exec(texto);
    expect(limite, "next.config.ts debe fijar experimental.serverActions.bodySizeLimit en mb").not.toBeNull();
    const bytes = Number(limite?.[1] ?? 0) * 1024 * 1024;
    expect(bytes).toBeGreaterThanOrEqual(cargaPorDefecto.maximoDeBytes + margenDeMultipart);
  });
});
