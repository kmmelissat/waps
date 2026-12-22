import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { combinarAjustes, vistaPreviaDeAjustes, type BaseDeAjustes } from "@/dominio/ajustes/combinar";

const base: BaseDeAjustes = {
  whatsapp: "50377449291",
  contactos: [{ etiqueta: "Ventas", telefono: "50377449291" }],
  horasParaPagar: 48,
  sucursales: [
    { codigo: "centro", nombre: "Centro", direccion: "Calle 1", horario: "9 a 5" },
    { codigo: "norte", nombre: "Norte" },
  ],
  promociones: [{ titulo: "Base", texto: "De archivo" }],
  garantia: { titulo: "Garantía", texto: "6 meses", puntos: ["Cobertura total"] },
  pagos: { titulo: "Pagos", formas: [{ titulo: "Efectivo", texto: "En tienda" }] },
};

describe("combinarAjustes", () => {
  it("sin ajustes devuelve la base", () => {
    expect(combinarAjustes(base, {})).toEqual(base);
  });

  it("cada campo guardado sobrescribe al de la base y el resto se queda", () => {
    const combinado = combinarAjustes(base, { horasParaPagar: 24, promociones: [{ titulo: "Nueva", texto: "x" }] });
    expect(combinado.horasParaPagar).toBe(24);
    expect(combinado.promociones).toEqual([{ titulo: "Nueva", texto: "x" }]);
    expect(combinado.whatsapp).toBe(base.whatsapp);
    expect(combinado.garantia).toEqual(base.garantia);
  });

  it("una lista de promociones vacía guardada apaga las de la base", () => {
    expect(combinarAjustes(base, { promociones: [] }).promociones).toEqual([]);
  });

  it("las sucursales se combinan por código, campo por campo", () => {
    const combinado = combinarAjustes(base, { sucursales: [{ codigo: "centro", nombre: "Centro Histórico", horario: "10 a 6" }] });
    expect(combinado.sucursales).toEqual([
      { codigo: "centro", nombre: "Centro Histórico", direccion: "Calle 1", horario: "10 a 6" },
      { codigo: "norte", nombre: "Norte" },
    ]);
  });

  it("ignora sucursales que la base no tiene y conserva el orden de la base", () => {
    const combinado = combinarAjustes(base, { sucursales: [{ codigo: "sur", nombre: "Sur" }] });
    expect(combinado.sucursales.map((sucursal) => sucursal.codigo)).toEqual(["centro", "norte"]);
  });

  it("no modifica la base", () => {
    const copia = structuredClone(base);
    combinarAjustes(base, { whatsapp: "1", sucursales: [{ codigo: "centro", nombre: "Otro" }] });
    expect(base).toEqual(copia);
  });

  it("combinar dos veces lo mismo da lo mismo", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 720 }), (horas) => {
        const una = combinarAjustes(base, { horasParaPagar: horas });
        expect(combinarAjustes(una, { horasParaPagar: horas })).toEqual(una);
      }),
    );
  });
});

describe("vistaPreviaDeAjustes", () => {
  const hoy = "2026-12-22";

  it("arma el enlace de WhatsApp y el plazo en palabras", () => {
    const previa = vistaPreviaDeAjustes(base, hoy);
    expect(previa.enlaceDeWhatsapp).toBe("https://wa.me/50377449291");
    expect(previa.plazoDeReserva).toBe("48 horas (2 días)");
    expect(vistaPreviaDeAjustes({ ...base, horasParaPagar: 1 }, hoy).plazoDeReserva).toBe("1 hora");
    expect(vistaPreviaDeAjustes({ ...base, horasParaPagar: 36 }, hoy).plazoDeReserva).toBe("36 horas");
    expect(vistaPreviaDeAjustes({ ...base, horasParaPagar: 72 }, hoy).plazoDeReserva).toBe("72 horas (3 días)");
  });

  it("sin WhatsApp no hay enlace", () => {
    expect(vistaPreviaDeAjustes({ ...base, whatsapp: undefined }, hoy).enlaceDeWhatsapp).toBeUndefined();
  });

  it("separa las promociones visibles de las vencidas y cuenta los días que quedan", () => {
    const previa = vistaPreviaDeAjustes(
      {
        ...base,
        promociones: [
          { titulo: "Sin fecha", texto: "x" },
          { titulo: "Hoy", texto: "x", vigenciaHasta: "2026-12-22" },
          { titulo: "Pronto", texto: "x", vigenciaHasta: "2026-12-25" },
          { titulo: "Vencida", texto: "x", vigenciaHasta: "2026-12-01" },
        ],
      },
      hoy,
    );
    expect(previa.promociones.map((promocion) => [promocion.titulo, promocion.estado, promocion.diasRestantes])).toEqual([
      ["Sin fecha", "vigente", undefined],
      ["Hoy", "vigente", 0],
      ["Pronto", "vigente", 3],
      ["Vencida", "vencida", undefined],
    ]);
  });

  it("muestra horario y dirección de cada sucursal, con «Sin horario» cuando falta", () => {
    const previa = vistaPreviaDeAjustes(base, hoy);
    expect(previa.sucursales).toEqual([
      { codigo: "centro", nombre: "Centro", direccion: "Calle 1", horario: "9 a 5" },
      { codigo: "norte", nombre: "Norte", direccion: undefined, horario: "Sin horario" },
    ]);
  });
});
