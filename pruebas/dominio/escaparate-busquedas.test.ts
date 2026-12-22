import { describe, expect, it } from "vitest";
import { esquemaEscaparate } from "@/config/escaparate";

describe("búsquedas sugeridas del escaparate", () => {
  it("por defecto no hay ninguna", () => {
    expect(esquemaEscaparate.parse(undefined).busquedasSugeridas).toEqual([]);
  });

  it("guarda las que da la configuración", () => {
    const leido = esquemaEscaparate.parse({ busquedasSugeridas: ["iPhone 17", "MacBook"] });
    expect(leido.busquedasSugeridas).toEqual(["iPhone 17", "MacBook"]);
  });

  it("rechaza textos vacíos y más de seis", () => {
    expect(esquemaEscaparate.safeParse({ busquedasSugeridas: [""] }).success).toBe(false);
    expect(esquemaEscaparate.safeParse({ busquedasSugeridas: ["a", "b", "c", "d", "e", "f", "g"] }).success).toBe(false);
  });
});
