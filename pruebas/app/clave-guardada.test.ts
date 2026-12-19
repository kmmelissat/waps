import { describe, expect, it } from "vitest";
import { claveGuardadaParaLaFirma } from "@/app/tienda/compra/clave-guardada";

const firma = "carrito-1";

describe("clave de compra guardada en el navegador", () => {
  it("devuelve la clave cuando la firma es la misma", () => {
    expect(claveGuardadaParaLaFirma(JSON.stringify({ firma, clave: "abc" }), firma)).toBe("abc");
  });

  it("no la devuelve si la firma cambió", () => {
    expect(claveGuardadaParaLaFirma(JSON.stringify({ firma: "otra", clave: "abc" }), firma)).toBeNull();
  });

  it.each([
    ["sin nada guardado", null],
    ["texto que no es JSON", "esto no es json"],
    ["JSON de otra forma", JSON.stringify(["abc"])],
    ["clave que no es texto", JSON.stringify({ firma, clave: 5 })],
    ["falta la clave", JSON.stringify({ firma })],
    ["clave vacía", JSON.stringify({ firma, clave: "" })],
    ["null", "null"],
  ])("la ignora: %s", (_caso, texto) => {
    expect(claveGuardadaParaLaFirma(texto, firma)).toBeNull();
  });
});
