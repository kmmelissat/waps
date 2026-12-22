import { describe, expect, it } from "vitest";
import { ordenarComoEnLaConfiguracion } from "@/dominio/tienda";

const sucursales = [
  { codigo: "ahuachapan", nombre: "Ahuachapán" },
  { codigo: "cascadas", nombre: "Las Cascadas" },
  { codigo: "san_miguel", nombre: "San Miguel" },
  { codigo: "extra", nombre: "Extra" },
];

describe("orden de las sucursales de la tienda", () => {
  it("sigue el orden de la configuración, con la casa matriz primero", () => {
    const orden = ordenarComoEnLaConfiguracion(sucursales, ["cascadas", "san_miguel", "ahuachapan"]);
    expect(orden.map((s) => s.codigo)).toEqual(["cascadas", "san_miguel", "ahuachapan", "extra"]);
  });

  it("deja al final las que la configuración no menciona, sin perderlas", () => {
    const orden = ordenarComoEnLaConfiguracion(sucursales, []);
    expect(orden.map((s) => s.codigo)).toEqual(["ahuachapan", "cascadas", "san_miguel", "extra"]);
  });

  it("no cambia la lista original", () => {
    const copia = [...sucursales];
    ordenarComoEnLaConfiguracion(sucursales, ["cascadas"]);
    expect(sucursales).toEqual(copia);
  });
});

describe("orden de las categorías de la tienda", () => {
  it("pone primero las categorías que la configuración pone primero", () => {
    const categorias = [
      { codigo: "accesorios", nombre: "Accesorios" },
      { codigo: "relojes", nombre: "Apple Watch y relojes" },
      { codigo: "equipos", nombre: "Celulares" },
    ];
    const orden = ordenarComoEnLaConfiguracion(categorias, ["equipos", "computadoras", "relojes", "accesorios"]);
    expect(orden.map((c) => c.nombre)).toEqual(["Celulares", "Apple Watch y relojes", "Accesorios"]);
  });
});
