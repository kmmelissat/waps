import { describe, expect, it } from "vitest";
import { enlaceDeSeguimientoVigente, normalizarCodigoDePedido, pasosDelSeguimiento, telefonosCoinciden } from "@/dominio/seguimiento";

describe("enlaceDeSeguimientoVigente", () => {
  const terminada = new Date("2026-12-01T12:00:00Z");
  it("vale hasta justo antes de cumplirse los días", () => {
    expect(enlaceDeSeguimientoVigente(terminada, new Date("2026-12-08T11:59:59Z"), 7)).toBe(true);
  });
  it("deja de valer al cumplirse los días", () => {
    expect(enlaceDeSeguimientoVigente(terminada, new Date("2026-12-08T12:00:00Z"), 7)).toBe(false);
  });
});

const pasos = ["reservado", "pagado", "preparado", "entregado"];

describe("pasosDelSeguimiento", () => {
  it("marca lo hecho, el paso actual y lo que falta", () => {
    expect(pasosDelSeguimiento("pagado", pasos).map((paso) => paso.situacion)).toEqual(["hecho", "actual", "pendiente", "pendiente"]);
  });

  it("al inicio solo el primero es el actual", () => {
    expect(pasosDelSeguimiento("reservado", pasos).map((paso) => paso.situacion)).toEqual(["actual", "pendiente", "pendiente", "pendiente"]);
  });

  it("al entregar todo queda hecho", () => {
    expect(pasosDelSeguimiento("entregado", pasos).map((paso) => paso.situacion)).toEqual(["hecho", "hecho", "hecho", "hecho"]);
  });

  it("un estado fuera de la línea no marca nada como hecho", () => {
    expect(pasosDelSeguimiento("cancelado", pasos).map((paso) => paso.situacion)).toEqual(["pendiente", "pendiente", "pendiente", "pendiente"]);
  });

  it("conserva el estado de cada paso", () => {
    expect(pasosDelSeguimiento("reservado", pasos).map((paso) => paso.estado)).toEqual(pasos);
  });
});

describe("telefonosCoinciden", () => {
  it("ignora espacios, guiones, paréntesis y el signo más", () => {
    expect(telefonosCoinciden("7744-9291", "(7744) 9291")).toBe(true);
    expect(telefonosCoinciden("+503 7744 9291", "50377449291")).toBe(true);
  });

  it("acepta que uno traiga el código de país y el otro no", () => {
    expect(telefonosCoinciden("77449291", "+503 7744-9291")).toBe(true);
    expect(telefonosCoinciden("+503 7744-9291", "77449291")).toBe(true);
  });

  it("rechaza números distintos", () => {
    expect(telefonosCoinciden("7744-9291", "7744-9292")).toBe(false);
    expect(telefonosCoinciden("7744-9291", "6744-9291")).toBe(false);
  });

  it("no acepta coincidencias parciales cortas ni textos vacíos", () => {
    expect(telefonosCoinciden("9291", "77449291")).toBe(false);
    expect(telefonosCoinciden("", "")).toBe(false);
    expect(telefonosCoinciden("abc", "abc")).toBe(false);
  });
});

describe("normalizarCodigoDePedido", () => {
  it("pasa a mayúsculas y quita espacios", () => {
    expect(normalizarCodigoDePedido("  p-ab3k9z ")).toBe("P-AB3K9Z");
  });

  it("agrega el prefijo si falta el guion", () => {
    expect(normalizarCodigoDePedido("pab3k9z")).toBe("P-AB3K9Z");
    expect(normalizarCodigoDePedido("ab3k9z")).toBe("P-AB3K9Z");
  });
});
