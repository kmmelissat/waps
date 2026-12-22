import { describe, expect, it } from "vitest";
import { coincideConBusqueda } from "@/dominio/carga-busqueda";

const valores = { sku: "TEL-A15-128", producto: "Teléfono Alfa", imei: "35-000000-000011 9", marca: "Marca Uno", costo: "410.00" };

describe("buscar una fila de la carga", () => {
  it("encuentra por nombre sin importar mayúsculas ni tildes", () => {
    expect(coincideConBusqueda(valores, "telefono al")).toBe(true);
    expect(coincideConBusqueda(valores, "ALFA")).toBe(true);
  });

  it("encuentra por SKU y por IMEI aunque lleven guiones o espacios", () => {
    expect(coincideConBusqueda(valores, "tel a15")).toBe(true);
    expect(coincideConBusqueda(valores, "tela15128")).toBe(true);
    expect(coincideConBusqueda(valores, "350000000000119")).toBe(true);
  });

  it("no busca en las demás columnas ni une dos columnas", () => {
    expect(coincideConBusqueda(valores, "Marca Uno")).toBe(false);
    expect(coincideConBusqueda(valores, "410")).toBe(false);
    expect(coincideConBusqueda(valores, "128teléfono")).toBe(false);
  });

  it("una búsqueda vacía o solo de signos no filtra nada o no encuentra nada", () => {
    expect(coincideConBusqueda(valores, "   ")).toBe(true);
    expect(coincideConBusqueda(valores, "---")).toBe(false);
  });
});
