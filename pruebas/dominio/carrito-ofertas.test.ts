import { describe, expect, it } from "vitest";
import { aplicarOfertasAlCarrito, evaluarCarrito, precioCobrado, type ProductoDelCarrito } from "@/dominio/carrito";

const producto = (id: string, sku: string, precioCentavos: number): ProductoDelCarrito => ({
  id,
  sku,
  nombre: sku,
  categoria: "accesorios",
  precioCentavos,
  porUnidad: false,
  disponiblePorSucursal: { s1: 5 },
});

describe("precioCobrado", () => {
  it("cobra la oferta solo si es menor al precio de lista", () => {
    expect(precioCobrado(12_900, 10_900)).toBe(10_900);
    expect(precioCobrado(12_900, 12_900)).toBe(12_900);
    expect(precioCobrado(12_900, 15_000)).toBe(12_900);
    expect(precioCobrado(12_900, undefined)).toBe(12_900);
  });
});

describe("aplicarOfertasAlCarrito", () => {
  const productos = new Map([
    ["a", producto("a", "AC-AIRP-4", 12_900)],
    ["b", producto("b", "AC-CAB-2", 1_900)],
  ]);

  it("baja el precio de los productos con oferta, sin distinguir mayúsculas del SKU", () => {
    const aplicado = aplicarOfertasAlCarrito(productos, [{ sku: "ac-airp-4", precioCentavos: 10_900 }]);
    expect(aplicado.get("a")?.precioCentavos).toBe(10_900);
    expect(aplicado.get("b")?.precioCentavos).toBe(1_900);
  });

  it("no toca el original ni sube precios", () => {
    const aplicado = aplicarOfertasAlCarrito(productos, [{ sku: "AC-CAB-2", precioCentavos: 5_000 }]);
    expect(aplicado.get("b")?.precioCentavos).toBe(1_900);
    expect(productos.get("a")?.precioCentavos).toBe(12_900);
  });

  it("el total del carrito usa el precio de oferta", () => {
    const aplicado = aplicarOfertasAlCarrito(productos, [{ sku: "AC-AIRP-4", precioCentavos: 10_900 }]);
    const evaluado = evaluarCarrito([{ productoId: "a", cantidad: 2 }], aplicado, ["s1"]);
    expect(evaluado.totalCentavos).toBe(21_800);
  });
});
