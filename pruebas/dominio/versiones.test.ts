import { describe, expect, it } from "vitest";
import { detalleDelProducto, modeloDelNombre, versionesDelModelo } from "@/dominio/versiones";

const iphone = (id: string, nombre: string, color: string | null, precioCentavos: number, categoria = "equipos") => ({
  id,
  sku: id.toUpperCase(),
  nombre,
  categoria,
  precioCentavos,
  total: 3,
  atributos: color === null ? {} : { color },
});

describe("modeloDelNombre", () => {
  it("quita la capacidad y deja el modelo", () => {
    expect(modeloDelNombre("iPhone 16 128 GB")).toBe("iPhone 16");
    expect(modeloDelNombre("MacBook Air 13\" M3 256 GB")).toBe("MacBook Air 13\" M3");
    expect(modeloDelNombre("AirPods Pro 2")).toBe("AirPods Pro 2");
  });
});

describe("detalleDelProducto", () => {
  it("junta capacidad y color cuando existen", () => {
    expect(detalleDelProducto("iPhone 16 256 GB", { color: "Rosa" })).toBe("256 GB · Rosa");
    expect(detalleDelProducto("iPhone 16", { color: "Rosa", almacenamiento: "128 GB" })).toBe("128 GB · Rosa");
    expect(detalleDelProducto("AirPods Pro 2", {})).toBeNull();
    expect(detalleDelProducto("Galaxy", { color: "  " })).toBeNull();
  });
});

describe("versionesDelModelo", () => {
  const todos = [
    iphone("a", "iPhone 16 256 GB", "Rosa", 89900),
    iphone("b", "iPhone 16 128 GB", "Ultramarino", 79900),
    iphone("c", "iPhone 16 Pro 256 GB", "Titanio natural", 109900),
    iphone("d", "iPhone 16 1 TB", "Negro", 129900),
    iphone("e", "iPhone 16 128 GB", "Negro", 79900, "accesorios"),
  ];

  it("lista las versiones del mismo modelo y categoría, de menor a mayor capacidad", () => {
    const versiones = versionesDelModelo("a", todos);
    expect(versiones.map((version) => version.id)).toEqual(["b", "a", "d"]);
    expect(versiones.find((version) => version.id === "a")?.actual).toBe(true);
    expect(versiones.filter((version) => version.actual)).toHaveLength(1);
  });

  it("no inventa versiones cuando el modelo solo tiene una", () => {
    expect(versionesDelModelo("c", todos)).toEqual([]);
  });

  it("devuelve vacío si el producto no existe", () => {
    expect(versionesDelModelo("zzz", todos)).toEqual([]);
  });
});
