import { describe, expect, it } from "vitest";
import { buscarSucursal, type SucursalConocida } from "@/dominio/carga-sucursales";

const sucursales: readonly SucursalConocida[] = [
  { codigo: "las_ramblas_santa_tecla", nombre: "Las Ramblas Santa Tecla", variantes: [] },
  { codigo: "las_ramblas_santa_ana", nombre: "Las Ramblas Santa Ana", variantes: [] },
  { codigo: "san_miguel", nombre: "San Miguel", variantes: ["SM"] },
  { codigo: "centro", nombre: "Centro", variantes: [] },
  { codigo: "norte", nombre: "Norte", variantes: [] },
];

describe("buscarSucursal", () => {
  it("el nombre tal cual es exacto", () => {
    expect(buscarSucursal("Las Ramblas Santa Tecla", sucursales)).toEqual({ tipo: "exacta", codigo: "las_ramblas_santa_tecla" });
  });

  it.each(["ramblas - santa tecla", "LAS RAMBLAS SANTA TECLA", "Ramblas Santa Tecla", "  las  ramblas   santa técla "])("%j es una variante aceptada", (texto) => {
    expect(buscarSucursal(texto, sucursales)).toEqual({ tipo: "variante", codigo: "las_ramblas_santa_tecla" });
  });

  it("acepta las variantes de la configuración", () => {
    expect(buscarSucursal("sm", sucursales)).toEqual({ tipo: "variante", codigo: "san_miguel" });
  });

  it("la ciudad sola se acepta si identifica una sola sucursal", () => {
    expect(buscarSucursal("Santa Tecla", sucursales)).toEqual({ tipo: "variante", codigo: "las_ramblas_santa_tecla" });
  });

  it("«Las Ramblas» a secas es ambigua y no propone ninguna", () => {
    expect(buscarSucursal("Las Ramblas", sucursales)).toEqual({ tipo: "ambigua", candidatas: ["las_ramblas_santa_tecla", "las_ramblas_santa_ana"] });
    expect(buscarSucursal("ramblas", sucursales).tipo).toBe("ambigua");
  });

  it.each([
    ["Las Rambals Santa Ana", "las_ramblas_santa_ana"],
    ["Centr0", "centro"],
    ["Nrte", "norte"],
  ])("%j se sugiere como %s", (texto, codigo) => {
    expect(buscarSucursal(texto, sucursales)).toEqual({ tipo: "sugerida", codigo });
  });

  it("un texto lejano de todo es desconocido", () => {
    expect(buscarSucursal("Bodega de Marte", sucursales)).toEqual({ tipo: "desconocida" });
  });

  it("vacío o solo espacios es vacío", () => {
    expect(buscarSucursal("", sucursales)).toEqual({ tipo: "vacia" });
    expect(buscarSucursal("   ", sucursales)).toEqual({ tipo: "vacia" });
  });

  it("si dos sucursales quedan igual de cerca, no adivina", () => {
    const gemelas: readonly SucursalConocida[] = [
      { codigo: "a", nombre: "Plaza Norte", variantes: [] },
      { codigo: "b", nombre: "Plaza Nortr", variantes: [] },
    ];
    expect(buscarSucursal("Plaza Nortx", gemelas).tipo).toBe("ambigua");
  });

  it("no inventa una sucursal por algo que no es una sucursal", () => {
    expect(buscarSucursal("Total", sucursales)).toEqual({ tipo: "desconocida" });
    expect(buscarSucursal("=SUMA(A1:A9)", sucursales)).toEqual({ tipo: "desconocida" });
  });
});
