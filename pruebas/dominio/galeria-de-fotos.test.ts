import { describe, expect, it } from "vitest";
import { fotosPorSku, galeriaDeSku } from "@/dominio/escaparate";

describe("galeriaDeSku", () => {
  const fotos = fotosPorSku(["IP-16-128.jpg", "IP-16-128.2.webp", "IP-16-128.3.png", "IP-16-256.png", "OTRO.2.jpg"]);

  it("pone la foto principal primero y las numeradas después, en orden", () => {
    expect(galeriaDeSku(fotos, "IP-16-128")).toEqual(["/productos/IP-16-128.jpg", "/productos/IP-16-128.2.webp", "/productos/IP-16-128.3.png"]);
  });

  it("no mezcla las fotos de otro SKU", () => {
    expect(galeriaDeSku(fotos, "IP-16-256")).toEqual(["/productos/IP-16-256.png"]);
  });

  it("no inventa galería si no hay foto principal", () => {
    expect(galeriaDeSku(fotos, "OTRO")).toEqual([]);
    expect(galeriaDeSku(fotos, "NO-EXISTE")).toEqual([]);
  });

  it("ignora mayúsculas en el SKU", () => {
    expect(galeriaDeSku(fotos, "ip-16-128")).toHaveLength(3);
  });
});
