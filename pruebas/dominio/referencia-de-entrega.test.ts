import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { limpiarReferencia } from "@/dominio/entregas";

describe("limpiarReferencia", () => {
  it("una referencia ausente, vacía o en blanco no existe", () => {
    for (const valor of [undefined, null, "", " ", "   ", "\n", "\t \n"]) {
      expect(limpiarReferencia(valor)).toBeNull();
    }
  });

  it("una referencia con texto se guarda sin espacios sobrantes", () => {
    expect(limpiarReferencia("  Portón verde, frente a la tienda ")).toBe("Portón verde, frente a la tienda");
  });

  it("el resultado nunca es una cadena vacía ni tiene espacios en los bordes", () => {
    fc.assert(
      fc.property(fc.option(fc.string(), { nil: undefined }), (valor) => {
        const limpia = limpiarReferencia(valor);
        expect(limpia === null || (limpia !== "" && limpia === limpia.trim())).toBe(true);
      }),
    );
  });

  it("limpiar dos veces da lo mismo que limpiar una", () => {
    fc.assert(fc.property(fc.string(), (valor) => {
      expect(limpiarReferencia(limpiarReferencia(valor))).toBe(limpiarReferencia(valor));
    }));
  });
});
