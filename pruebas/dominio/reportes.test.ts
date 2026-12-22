import { describe, expect, it } from "vitest";
import { armarReporte, atajosDeReporte, resolverRangoDeReporte, sumarDias, type LineaVendida } from "@/dominio/reportes";

const zona = "America/El_Salvador";

let contador = 0;
function linea(extra: Partial<Omit<LineaVendida, "pagadoEn">> & { readonly pagadoEn: string }): LineaVendida {
  contador += 1;
  const { pagadoEn, ...resto } = extra;
  return {
    pedidoId: `p${contador}`,
    pagadoEn: new Date(pagadoEn),
    sucursalId: "s1",
    sucursal: "Centro",
    categoria: "Celulares",
    productoId: "a",
    producto: "Producto A",
    sku: "A",
    cantidad: 1,
    precio: 1000,
    costo: 600,
    ...resto,
  };
}

const rango = { desde: "2026-12-01", hasta: "2026-12-07" };

describe("rango de fechas del reporte", () => {
  it("sin fechas usa los últimos 30 días hasta hoy", () => {
    const resultado = resolverRangoDeReporte({}, "2026-12-22");
    expect(resultado.rango).toEqual({ desde: "2026-11-23", hasta: "2026-12-22" });
    expect(resultado.aviso).toBeNull();
  });

  it("acepta un rango válido", () => {
    expect(resolverRangoDeReporte({ desde: "2026-12-01", hasta: "2026-12-10" }, "2026-12-22")).toEqual({ rango: { desde: "2026-12-01", hasta: "2026-12-10" }, aviso: null });
  });

  it("una fecha mal escrita o imposible cae al rango por defecto y avisa", () => {
    for (const desde of ["ayer", "2026-13-01", "2026-02-30", "2026-1-1"]) {
      const resultado = resolverRangoDeReporte({ desde, hasta: "2026-12-10" }, "2026-12-22");
      expect(resultado.rango).toEqual({ desde: "2026-11-23", hasta: "2026-12-22" });
      expect(resultado.aviso).not.toBeNull();
    }
  });

  it("si solo llega una fecha, usa la otra por defecto", () => {
    expect(resolverRangoDeReporte({ desde: "2026-12-15" }, "2026-12-22").rango).toEqual({ desde: "2026-12-15", hasta: "2026-12-22" });
    expect(resolverRangoDeReporte({ hasta: "2026-12-10" }, "2026-12-22").rango).toEqual({ desde: "2026-11-11", hasta: "2026-12-10" });
  });

  it("rechaza un rango al revés y uno de más de un año", () => {
    expect(resolverRangoDeReporte({ desde: "2026-12-10", hasta: "2026-12-01" }, "2026-12-22").aviso).not.toBeNull();
    const largo = resolverRangoDeReporte({ desde: "2025-01-01", hasta: "2026-12-01" }, "2026-12-22");
    expect(largo.aviso).not.toBeNull();
    expect(largo.rango).toEqual({ desde: "2026-11-23", hasta: "2026-12-22" });
  });

  it("un año completo sí cabe", () => {
    expect(resolverRangoDeReporte({ desde: "2026-01-01", hasta: "2026-12-31" }, "2026-12-22").aviso).toBeNull();
  });

  it("suma días cruzando mes y año", () => {
    expect(sumarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(sumarDias("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("atajos de fechas", () => {
  it("ofrece 7 días, 30 días, este mes y el mes pasado", () => {
    expect(atajosDeReporte("2026-12-22")).toEqual([
      { clave: "7-dias", etiqueta: "Últimos 7 días", desde: "2026-12-16", hasta: "2026-12-22" },
      { clave: "30-dias", etiqueta: "Últimos 30 días", desde: "2026-11-23", hasta: "2026-12-22" },
      { clave: "este-mes", etiqueta: "Este mes", desde: "2026-12-01", hasta: "2026-12-22" },
      { clave: "mes-pasado", etiqueta: "Mes pasado", desde: "2026-11-01", hasta: "2026-11-30" },
    ]);
  });

  it("el mes pasado de enero es diciembre del año anterior y respeta febrero", () => {
    expect(atajosDeReporte("2027-01-05").at(-1)).toMatchObject({ desde: "2026-12-01", hasta: "2026-12-31" });
    expect(atajosDeReporte("2028-03-10").at(-1)).toMatchObject({ desde: "2028-02-01", hasta: "2028-02-29" });
  });

  it("todos los atajos son rangos que el reporte acepta tal cual", () => {
    for (const atajo of atajosDeReporte("2026-12-22")) {
      expect(resolverRangoDeReporte(atajo, "2026-12-22")).toEqual({ rango: { desde: atajo.desde, hasta: atajo.hasta }, aviso: null });
    }
  });
});

describe("armar el reporte", () => {
  it("suma ventas, costo, ganancia y margen del rango", () => {
    const reporte = armarReporte([linea({ pagadoEn: "2026-12-02T15:00:00Z", cantidad: 2, precio: 1000, costo: 600 })], rango, zona);
    expect(reporte.total).toEqual({ ventas: 2000, costo: 1200, ganancia: 800, margen: 40, pedidos: 1, unidades: 2 });
  });

  it("sin ventas, el margen es nulo y no se divide entre cero", () => {
    const reporte = armarReporte([], rango, zona);
    expect(reporte.total).toEqual({ ventas: 0, costo: 0, ganancia: 0, margen: null, pedidos: 0, unidades: 0 });
    expect(reporte.porProducto).toEqual([]);
    expect(reporte.masVendidos).toEqual([]);
    expect(reporte.menosVendidos).toEqual([]);
  });

  it("una venta con pérdida da ganancia y margen negativos", () => {
    const reporte = armarReporte([linea({ pagadoEn: "2026-12-02T15:00:00Z", precio: 500, costo: 600 })], rango, zona);
    expect(reporte.total.ganancia).toBe(-100);
    expect(reporte.total.margen).toBe(-20);
  });

  it("redondea el margen a un decimal", () => {
    const reporte = armarReporte([linea({ pagadoEn: "2026-12-02T15:00:00Z", precio: 300, costo: 100 })], rango, zona);
    expect(reporte.total.margen).toBe(66.7);
  });

  it("cuenta un pedido una sola vez aunque tenga varias líneas", () => {
    const reporte = armarReporte(
      [linea({ pedidoId: "x", pagadoEn: "2026-12-02T15:00:00Z" }), linea({ pedidoId: "x", pagadoEn: "2026-12-02T15:00:00Z", productoId: "b", producto: "B", sku: "B" })],
      rango,
      zona,
    );
    expect(reporte.total.pedidos).toBe(1);
    expect(reporte.total.unidades).toBe(2);
  });

  it("entrega un día por cada fecha del rango, con ceros donde no hubo ventas", () => {
    const reporte = armarReporte([linea({ pagadoEn: "2026-12-03T15:00:00Z" })], rango, zona);
    expect(reporte.porDia.map((dia) => dia.dia)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(reporte.porDia.map((dia) => dia.ventas)).toEqual([0, 0, 1000, 0, 0, 0, 0]);
    expect(reporte.porDia[2]?.ganancia).toBe(400);
  });

  it("usa el día local, no el UTC, y respeta ambos extremos del rango", () => {
    const reporte = armarReporte(
      [
        linea({ pagadoEn: "2026-12-02T03:00:00Z", precio: 100, costo: 0 }),
        linea({ pagadoEn: "2026-12-01T06:00:00Z", precio: 200, costo: 0 }),
        linea({ pagadoEn: "2026-12-08T05:59:00Z", precio: 400, costo: 0 }),
        linea({ pagadoEn: "2026-12-08T06:00:00Z", precio: 800, costo: 0 }),
        linea({ pagadoEn: "2026-12-01T05:59:00Z", precio: 1600, costo: 0 }),
      ],
      rango,
      zona,
    );
    expect(reporte.porDia[0]?.ventas).toBe(100 + 200);
    expect(reporte.porDia[6]?.ventas).toBe(400);
    expect(reporte.total.ventas).toBe(700);
  });

  it("agrupa por sucursal y categoría, de mayor a menor venta", () => {
    const reporte = armarReporte(
      [
        linea({ pagadoEn: "2026-12-02T15:00:00Z", sucursalId: "s1", sucursal: "Centro", categoria: "Celulares", precio: 1000 }),
        linea({ pagadoEn: "2026-12-02T15:00:00Z", sucursalId: "s2", sucursal: "Norte", categoria: "Accesorios", precio: 3000 }),
        linea({ pagadoEn: "2026-12-03T15:00:00Z", sucursalId: "s2", sucursal: "Norte", categoria: "Celulares", precio: 500 }),
      ],
      rango,
      zona,
    );
    expect(reporte.porSucursal.map((fila) => [fila.nombre, fila.ventas])).toEqual([["Norte", 3500], ["Centro", 1000]]);
    expect(reporte.porCategoria.map((fila) => [fila.nombre, fila.ventas])).toEqual([["Accesorios", 3000], ["Celulares", 1500]]);
    expect(reporte.porSucursal[0]?.margen).toBe(Math.round(((3500 - 1200) / 3500) * 1000) / 10);
  });

  it("la suma de cada desglose es igual al total", () => {
    const lineas = [
      linea({ pagadoEn: "2026-12-02T15:00:00Z", sucursalId: "s1", precio: 1234, costo: 700, cantidad: 3 }),
      linea({ pagadoEn: "2026-12-04T15:00:00Z", sucursalId: "s2", sucursal: "Norte", productoId: "b", producto: "B", sku: "B", categoria: "Accesorios", precio: 99, costo: 40, cantidad: 7 }),
    ];
    const reporte = armarReporte(lineas, rango, zona);
    for (const desglose of [reporte.porDia, reporte.porSucursal, reporte.porCategoria, reporte.porProducto]) {
      expect(desglose.reduce((suma, fila) => suma + fila.ventas, 0)).toBe(reporte.total.ventas);
      expect(desglose.reduce((suma, fila) => suma + fila.ganancia, 0)).toBe(reporte.total.ganancia);
    }
  });

  it("junta las unidades de un producto aunque se haya vendido a distintos precios", () => {
    const reporte = armarReporte(
      [linea({ pagadoEn: "2026-12-02T15:00:00Z", precio: 1000, cantidad: 2 }), linea({ pagadoEn: "2026-12-03T15:00:00Z", precio: 900, cantidad: 1 })],
      rango,
      zona,
    );
    expect(reporte.porProducto).toHaveLength(1);
    expect(reporte.porProducto[0]).toMatchObject({ nombre: "Producto A", sku: "A", unidades: 3, ventas: 2900 });
  });

  it("separa lo más y lo menos vendido por unidades, sin repetir productos", () => {
    const productos = ["A", "B", "C", "D", "E", "F", "G", "H"];
    const lineas = productos.map((sku, indice) => linea({ pagadoEn: "2026-12-02T15:00:00Z", productoId: sku, producto: `Producto ${sku}`, sku, cantidad: 8 - indice }));
    const reporte = armarReporte(lineas, rango, zona);
    expect(reporte.masVendidos.map((fila) => fila.sku)).toEqual(["A", "B", "C", "D", "E"]);
    expect(reporte.menosVendidos.map((fila) => fila.sku)).toEqual(["H", "G", "F"]);
  });

  it("con pocos productos, lo menos vendido no repite lo más vendido", () => {
    const reporte = armarReporte([linea({ pagadoEn: "2026-12-02T15:00:00Z" })], rango, zona);
    expect(reporte.masVendidos).toHaveLength(1);
    expect(reporte.menosVendidos).toEqual([]);
  });

  it("desempata por venta y luego por nombre, siempre en el mismo orden", () => {
    const lineas = [
      linea({ pagadoEn: "2026-12-02T15:00:00Z", productoId: "z", producto: "Zeta", sku: "Z", cantidad: 1, precio: 100 }),
      linea({ pagadoEn: "2026-12-02T15:00:00Z", productoId: "a", producto: "Alfa", sku: "A", cantidad: 1, precio: 100 }),
      linea({ pagadoEn: "2026-12-02T15:00:00Z", productoId: "m", producto: "Medio", sku: "M", cantidad: 1, precio: 900 }),
    ];
    const reporte = armarReporte(lineas, rango, zona);
    expect(reporte.masVendidos.map((fila) => fila.sku)).toEqual(["M", "A", "Z"]);
    expect(armarReporte([...lineas].reverse(), rango, zona).masVendidos.map((fila) => fila.sku)).toEqual(["M", "A", "Z"]);
  });
});
