import { describe, expect, it } from "vitest";
import { sucursalesSugeridasDe } from "@/dominio/carga-sucursales";

const sucursales = [
  { codigo: "centro", nombre: "Centro", variantes: [] },
  { codigo: "norte", nombre: "Norte", variantes: [] },
];

const sugerida = { codigo: "sucursal_sugerida", nivel: "aviso" as const, mensaje: "x" };

describe("sucursales sugeridas de una revisión", () => {
  it("junta las filas que escriben la misma sucursal y propone su código", () => {
    const filas = [
      { valores: { sucursal: "Centrro" }, problemas: [sugerida] },
      { valores: { sucursal: "  CENTRRO " }, problemas: [sugerida] },
      { valores: { sucursal: "Nortee" }, problemas: [sugerida] },
      { valores: { sucursal: "Norte" }, problemas: [] },
    ];
    expect(sucursalesSugeridasDe(filas, sucursales)).toEqual([
      { texto: "Centrro", sucursal: "centro", filas: 2 },
      { texto: "Nortee", sucursal: "norte", filas: 1 },
    ]);
  });

  it("no lista las filas que no tienen una sucursal sugerida", () => {
    expect(sucursalesSugeridasDe([{ valores: { sucursal: "Norte" }, problemas: [] }], sucursales)).toEqual([]);
  });

  it("sin filas no hay nada que confirmar", () => {
    expect(sucursalesSugeridasDe([], sucursales)).toEqual([]);
  });
});
