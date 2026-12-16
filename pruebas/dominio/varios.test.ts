import { describe, expect, it } from "vitest";
import { validarAtributos, type DefinicionDeCampo } from "@/dominio/atributos";
import { puedeOperarEnSucursal } from "@/dominio/permisos";
import { motivoDeRechazoDeBase } from "@/dominio/proteccion-base";
import { diaLocal } from "@/dominio/zona-horaria";

const definiciones: DefinicionDeCampo[] = [
  { clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false },
  { clave: "almacenamiento", etiqueta: "Almacenamiento", tipo: "opcion", obligatorio: true, unico: false, opciones: ["64 GB", "128 GB"] },
  { clave: "peso", etiqueta: "Peso", tipo: "numero", obligatorio: false, unico: false },
];

describe("atributos de producto", () => {
  it("acepta atributos completos", () => {
    expect(validarAtributos(definiciones, { marca: "Alfa", almacenamiento: "64 GB" })).toEqual([]);
  });
  it("reporta faltantes, opciones inválidas y campos desconocidos", () => {
    const problemas = validarAtributos(definiciones, { almacenamiento: "1 TB", peso: "pesado", extra: 1 });
    expect(problemas).toEqual([
      "Marca es obligatorio",
      "Almacenamiento debe ser una de: 64 GB, 128 GB",
      "Peso debe ser un número",
      'El campo "extra" no existe en esta categoría',
    ]);
  });
});

describe("permisos por sucursal", () => {
  it("el dueño opera en todas, la sucursal solo en las suyas y el repartidor en ninguna", () => {
    expect(puedeOperarEnSucursal({ rol: "dueno", sucursalesIds: [] }, "a")).toBe(true);
    expect(puedeOperarEnSucursal({ rol: "sucursal", sucursalesIds: ["a"] }, "a")).toBe(true);
    expect(puedeOperarEnSucursal({ rol: "sucursal", sucursalesIds: ["a"] }, "b")).toBe(false);
    expect(puedeOperarEnSucursal({ rol: "repartidor", sucursalesIds: ["a"] }, "a")).toBe(false);
  });
});

describe("protección de base de datos", () => {
  it("acepta solo bases locales _dev o _test", () => {
    expect(motivoDeRechazoDeBase("postgres://u:p@localhost:5433/comercio_dev")).toBeNull();
    expect(motivoDeRechazoDeBase("postgres://u:p@127.0.0.1:5433/comercio_test")).toBeNull();
  });
  it("rechaza servidores remotos, nombres sin sufijo y URLs inválidas", () => {
    expect(motivoDeRechazoDeBase("postgres://u:p@db.ejemplo.com:5432/comercio_dev")).not.toBeNull();
    expect(motivoDeRechazoDeBase("postgres://u:p@localhost:5433/postgres")).not.toBeNull();
    expect(motivoDeRechazoDeBase("postgres://u:p@localhost:5433/comercio_produccion")).not.toBeNull();
    expect(motivoDeRechazoDeBase("no es una url")).not.toBeNull();
    expect(motivoDeRechazoDeBase("postgres://u:p@localhost.ejemplo.com/x_dev")).not.toBeNull();
  });
});

describe("día local", () => {
  it("usa la zona de El Salvador (UTC-6)", () => {
    expect(diaLocal(new Date("2026-03-10T05:59:00Z"), "America/El_Salvador")).toBe("2026-03-09");
    expect(diaLocal(new Date("2026-03-10T06:00:00Z"), "America/El_Salvador")).toBe("2026-03-10");
  });
});
