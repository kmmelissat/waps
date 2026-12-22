import { describe, expect, it } from "vitest";
import { esquemaEscaparate } from "@/config/escaparate";

const base = { titulo: "Navidad", texto: "Aprovecha." };

function leer(promocion: Record<string, unknown>) {
  return esquemaEscaparate.safeParse({ promociones: [{ ...base, ...promocion }] });
}

describe("colecciones de la portada", () => {
  const coleccion = { codigo: "regalos", titulo: "Regalos", lugar: "especial", criterio: { tipo: "precioHasta", centavos: 20_000 } };

  it("acepta cada tipo de criterio y usa [] por defecto", () => {
    expect(esquemaEscaparate.parse({}).colecciones).toEqual([]);
    const criterios = [{ tipo: "recientes" }, { tipo: "categoria", codigo: "accesorios" }, { tipo: "modelos", texto: "iPhone" }, { tipo: "condicion", condicion: "usado" }];
    for (const criterio of criterios) {
      expect(esquemaEscaparate.safeParse({ colecciones: [{ ...coleccion, criterio }] }).success).toBe(true);
    }
  });

  it("rechaza criterios desconocidos, precios no positivos y códigos repetidos", () => {
    expect(esquemaEscaparate.safeParse({ colecciones: [{ ...coleccion, criterio: { tipo: "azar" } }] }).success).toBe(false);
    expect(esquemaEscaparate.safeParse({ colecciones: [{ ...coleccion, criterio: { tipo: "precioHasta", centavos: 0 } }] }).success).toBe(false);
    expect(esquemaEscaparate.safeParse({ colecciones: [coleccion, coleccion] }).success).toBe(false);
  });
});

describe("promociones con imagen y enlace", () => {
  it("acepta una promoción sin imagen ni enlace", () => {
    expect(leer({}).success).toBe(true);
  });

  it("acepta una imagen de public/promociones y un enlace dentro de la tienda", () => {
    const resultado = leer({ imagen: "/promociones/navidad.webp", enlace: "/tienda/categoria/celulares" });
    expect(resultado.success).toBe(true);
  });

  it("rechaza imágenes fuera de public/promociones o de otro servidor", () => {
    expect(leer({ imagen: "https://otro.com/a.png" }).success).toBe(false);
    expect(leer({ imagen: "/promociones/../secreto.png" }).success).toBe(false);
    expect(leer({ imagen: "/productos/a.png" }).success).toBe(false);
    expect(leer({ imagen: "/promociones/a.svg" }).success).toBe(false);
  });

  it("rechaza enlaces que salen de la tienda", () => {
    expect(leer({ enlace: "https://otro.com" }).success).toBe(false);
    expect(leer({ enlace: "//otro.com" }).success).toBe(false);
    expect(leer({ enlace: "/panel" }).success).toBe(false);
    expect(leer({ enlace: "/tienda/../panel" }).success).toBe(false);
  });
});
