import { describe, expect, it } from "vitest";
import { agruparExistencias, antiguedad, plazoRestante, resumirExistencias } from "@/dominio/panel";
import { resumirVentas } from "@/dominio/ventas";

const zona = "America/El_Salvador";
const ahora = new Date("2026-12-17T18:00:00Z");
const venta = (iso: string, total: number) => ({ pagadoEn: new Date(iso), total });

describe("resumen de ventas", () => {
  it("suma el mes y compara con los mismos días del mes pasado", () => {
    const resumen = resumirVentas(
      [venta("2026-12-02T15:00:00Z", 10_000), venta("2026-12-17T15:00:00Z", 5_000), venta("2026-11-10T15:00:00Z", 6_000), venta("2026-11-25T15:00:00Z", 99_000)],
      ahora,
      zona,
    );
    expect(resumen.mes).toBe(15_000);
    expect(resumen.mesAnteriorMismosDias).toBe(6_000);
  });

  it("sin ventas del mes pasado no inventa una comparación", () => {
    expect(resumirVentas([venta("2026-12-02T15:00:00Z", 100)], ahora, zona).mesAnteriorMismosDias).toBeNull();
  });

  it("entrega siete días terminando hoy y usa el día local, no el UTC", () => {
    const resumen = resumirVentas([venta("2026-12-17T03:00:00Z", 700), venta("2026-12-12T20:00:00Z", 300)], ahora, zona);
    expect(resumen.porDia.map((dia) => dia.dia)).toEqual(["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]);
    expect(resumen.porDia.find((dia) => dia.dia === "2026-12-16")?.total).toBe(700);
    expect(resumen.porDia.find((dia) => dia.dia === "2026-12-12")?.total).toBe(300);
  });

  it("cruza el cambio de año", () => {
    const enero = new Date("2027-01-05T18:00:00Z");
    expect(resumirVentas([venta("2026-12-03T15:00:00Z", 400)], enero, zona).mesAnteriorMismosDias).toBe(400);
  });
});

const fila = (sku: string, sucursalId: string, disponible: number, reservada = 0) => ({ productoId: `id-${sku}`, sku, producto: `Producto ${sku}`, categoria: "Celulares", sucursalId, disponible, reservada });

describe("existencias del panel", () => {
  const productos = agruparExistencias([fila("A", "s1", 3, 1), fila("A", "s2", 2), fila("B", "s1", 0), fila("B", "s2", 0), fila("C", "s1", 1), fila("C", "s2", 0)]);

  it("agrupa una fila por producto y deja los agotados al final", () => {
    expect(productos.map((producto) => [producto.sku, producto.disponible])).toEqual([["A", 5], ["C", 1], ["B", 0]]);
    expect(productos[0]?.reservada).toBe(1);
  });

  it("resume unidades, reservadas, por agotarse y agotados con el umbral dado", () => {
    const resumen = resumirExistencias(productos, 2);
    expect(resumen).toMatchObject({ unidades: 6, reservadas: 1, porAgotarse: 1 });
    expect(resumen).not.toHaveProperty("agotados");
    expect(resumen.porReponer.map((producto) => producto.sku)).toEqual(["B", "C"]);
    expect(resumen.unidadesPorSucursal).toEqual({ s1: 4, s2: 2 });
  });
});

describe("textos de tiempo", () => {
  it("dice hace cuánto y cuánto falta", () => {
    expect(antiguedad(new Date("2026-12-17T17:20:00Z"), ahora)).toBe("Hace 40 min");
    expect(antiguedad(new Date("2026-12-17T15:00:00Z"), ahora)).toBe("Hace 3 h");
    expect(antiguedad(new Date("2026-12-16T12:00:00Z"), ahora)).toBe("Ayer");
    expect(plazoRestante(new Date("2026-12-17T10:00:00Z"), ahora, 48)).toBe("Vence en 40 h");
    expect(plazoRestante(new Date("2026-12-14T10:00:00Z"), ahora, 48)).toBe("Plazo vencido");
  });
});
