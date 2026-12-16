import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { completarImei, esImeiValido } from "@/dominio/imei";

const base14 = fc.stringMatching(/^\d{14}$/);

describe("imei", () => {
  it("acepta un IMEI de ejemplo conocido", () => {
    expect(esImeiValido("490154203237518")).toBe(true);
  });

  it("todo IMEI completado es válido", () => {
    fc.assert(fc.property(base14, (base) => esImeiValido(completarImei(base))));
  });

  it("cambiar un solo dígito invalida el IMEI", () => {
    fc.assert(
      fc.property(base14, fc.integer({ min: 0, max: 14 }), fc.integer({ min: 1, max: 9 }), (base, posicion, salto) => {
        const imei = completarImei(base);
        const digito = (Number(imei[posicion]) + salto) % 10;
        const alterado = `${imei.slice(0, posicion)}${digito}${imei.slice(posicion + 1)}`;
        expect(esImeiValido(alterado)).toBe(false);
      }),
    );
  });

  it("rechaza largos y caracteres incorrectos", () => {
    expect(esImeiValido("12345")).toBe(false);
    expect(esImeiValido("49015420323751X")).toBe(false);
    expect(esImeiValido("4901542032375189")).toBe(false);
  });
});
