import { describe, expect, it } from "vitest";
import { fotoDeSku, fotosPorSku, promocionesVigentes } from "@/dominio/escaparate";

describe("fotosPorSku", () => {
  it("asocia cada archivo con su SKU sin distinguir mayúsculas", () => {
    const fotos = fotosPorSku(["IP16-128.webp", "AC-FUN-17.png", "leeme.txt", ".oculto.jpg"]);
    expect(fotoDeSku(fotos, "ip16-128")).toBe("/productos/IP16-128.webp");
    expect(fotoDeSku(fotos, "AC-FUN-17")).toBe("/productos/AC-FUN-17.png");
    expect(fotoDeSku(fotos, "leeme")).toBeNull();
  });

  it("prefiere webp cuando hay dos formatos del mismo SKU", () => {
    const fotos = fotosPorSku(["A-1.png", "A-1.webp", "A-1.jpg"]);
    expect(fotoDeSku(fotos, "A-1")).toBe("/productos/A-1.webp");
  });

  it("devuelve null si el SKU no tiene foto", () => {
    expect(fotoDeSku(fotosPorSku([]), "X-9")).toBeNull();
  });

  it("no deja pasar rutas con barras", () => {
    expect(fotosPorSku(["../secreto.png", "a/b.png"]).size).toBe(0);
  });
});

describe("promocionesVigentes", () => {
  const promociones = [{ id: "a", vigenciaHasta: "2026-12-31" }, { id: "b" }, { id: "c", vigenciaHasta: "2026-12-20" }];

  it("incluye el último día y las que no vencen, y quita las vencidas", () => {
    expect(promocionesVigentes(promociones, "2026-12-31").map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("quita todas las que tienen fecha cuando ya pasó", () => {
    expect(promocionesVigentes(promociones, "2027-01-01").map((p) => p.id)).toEqual(["b"]);
  });
});
