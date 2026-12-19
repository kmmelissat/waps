import { describe, expect, it } from "vitest";
import { esPedidoVencido, fechaCorta, plazoVencidoHace, reservasPorVencer, resumirProductos, sugerirTraslados } from "@/dominio/panel";
import { resumirVentas } from "@/dominio/ventas";

describe("productos de un pedido en una sola frase", () => {
  it("dice el nombre cuando hay uno, con la cantidad si es más de una unidad", () => {
    expect(resumirProductos([{ nombre: "iPhone 16 128 GB", cantidad: 1 }])).toBe("iPhone 16 128 GB");
    expect(resumirProductos([{ nombre: "Funda iPhone 16", cantidad: 2 }])).toBe("2 × Funda iPhone 16");
  });

  it("pone el principal y cuenta los demás productos", () => {
    const productos = [
      { nombre: "iPhone 16 128 GB", cantidad: 1 },
      { nombre: "Funda iPhone 16", cantidad: 1 },
      { nombre: "Vidrio templado", cantidad: 3 },
    ];
    expect(resumirProductos(productos)).toBe("iPhone 16 128 GB +2 más");
    expect(resumirProductos(productos.slice(0, 2))).toBe("iPhone 16 128 GB +1 más");
  });

  it("no inventa nada si el pedido no tiene productos", () => {
    expect(resumirProductos([])).toBe("Sin productos");
  });
});

describe("traslados sugeridos", () => {
  const fila = (sku: string, sucursalId: string, disponible: number) => ({ sku, producto: `Producto ${sku}`, sucursalId, sucursal: `Sucursal ${sucursalId}`, disponible });

  it("sugiere mover de la sucursal que tiene de sobra a la que no tiene ninguno", () => {
    const sugerencias = sugerirTraslados([fila("A", "tecla", 0), fila("A", "cascadas", 7), fila("A", "ana", 1)], 2, 5);
    expect(sugerencias).toEqual([{ sku: "A", producto: "Producto A", desde: "Sucursal cascadas", hacia: "Sucursal tecla", disponibleDesde: 7, cantidad: 2 }]);
  });

  it("no sugiere si ninguna sucursal tiene de sobra ni si el producto está agotado en todas", () => {
    expect(sugerirTraslados([fila("A", "tecla", 0), fila("A", "cascadas", 4)], 2, 5)).toEqual([]);
    expect(sugerirTraslados([fila("A", "tecla", 0), fila("A", "cascadas", 0)], 2, 5)).toEqual([]);
  });

  it("no deja a la sucursal que da por debajo de lo que necesita", () => {
    const sugerencias = sugerirTraslados([fila("A", "t1", 0), fila("A", "t2", 0), fila("A", "t3", 0), fila("A", "cascadas", 7)], 2, 5);
    expect(sugerencias.map((s) => s.cantidad)).toEqual([2, 1]);
  });

  it("muestra primero lo que más sobra y respeta el máximo", () => {
    const filas = [fila("A", "t", 0), fila("A", "c", 6), fila("B", "t", 0), fila("B", "c", 12), fila("C", "t", 0), fila("C", "c", 9)];
    expect(sugerirTraslados(filas, 2, 2).map((s) => s.sku)).toEqual(["B", "C"]);
  });
});

describe("reservas por vencer", () => {
  const reserva = (id: string, horasCreada: number) => ({ id, creadoEn: new Date(ahora.getTime() - horasCreada * 3_600_000) });

  it("deja solo las que vencen dentro de la ventana, la más urgente primero, con las horas que faltan", () => {
    const resultado = reservasPorVencer([reserva("a", 40), reserva("b", 46), reserva("c", 5), reserva("d", 20)], ahora, 48, 12);
    expect(resultado.map((r) => [r.id, r.horasRestantes])).toEqual([
      ["b", 2],
      ["a", 8],
    ]);
  });

  it("ignora las que ya pasaron el plazo", () => {
    expect(reservasPorVencer([reserva("x", 49)], ahora, 48, 12)).toEqual([]);
  });
});

describe("comparación de ventas con el mes pasado", () => {
  it("dice con qué período compara: los mismos días del mes anterior", () => {
    const resumen = resumirVentas([], new Date("2026-12-17T18:00:00Z"), "America/El_Salvador");
    expect(resumen.periodoComparado).toEqual({ mes: "2026-11", hastaDia: 17 });
  });
});

const reglas = { sinPagar: "reservado", cancelado: "cancelado" };
const ahora = new Date("2026-12-17T18:00:00Z");

describe("pedido vencido", () => {
  it("es un cancelado que el sistema canceló mientras estaba sin pagar", () => {
    expect(esPedidoVencido("cancelado", { de: "reservado", usuarioId: null }, reglas)).toBe(true);
  });

  it("no lo es si una persona lo canceló", () => {
    expect(esPedidoVencido("cancelado", { de: "reservado", usuarioId: "u1" }, reglas)).toBe(false);
  });

  it("no lo es si el cliente lo canceló, aunque no haya usuario del panel", () => {
    const conMotivo = { sinPagar: "reservado", cancelado: "cancelado", motivoDeVencimiento: "Venció el plazo" };
    expect(esPedidoVencido("cancelado", { de: "reservado", usuarioId: null, motivo: "Cancelado por el cliente" }, conMotivo)).toBe(false);
    expect(esPedidoVencido("cancelado", { de: "reservado", usuarioId: null, motivo: "Venció el plazo" }, conMotivo)).toBe(true);
    expect(esPedidoVencido("cancelado", { de: "reservado", usuarioId: null, motivo: null }, conMotivo)).toBe(true);
  });

  it("no lo es si ya estaba pagado cuando se canceló", () => {
    expect(esPedidoVencido("cancelado", { de: "pagado", usuarioId: null }, reglas)).toBe(false);
  });

  it("no lo es si el pedido no está cancelado o no hay cambio que mirar", () => {
    expect(esPedidoVencido("reservado", { de: "reservado", usuarioId: null }, reglas)).toBe(false);
    expect(esPedidoVencido("cancelado", undefined, reglas)).toBe(false);
  });
});

describe("cuánto hace que venció el plazo", () => {
  it("cuenta desde el final del plazo y no desde la creación", () => {
    const creado = new Date("2026-12-15T14:00:00Z");
    expect(plazoVencidoHace(creado, ahora, 48)).toBe("Venció hace 4 h");
  });

  it("usa minutos si pasó menos de una hora y días si pasó más de un día", () => {
    expect(plazoVencidoHace(new Date("2026-12-15T17:30:00Z"), ahora, 48)).toBe("Venció hace 30 min");
    expect(plazoVencidoHace(new Date("2026-12-10T18:00:00Z"), ahora, 48)).toBe("Venció hace 5 días");
    expect(plazoVencidoHace(new Date("2026-12-14T18:00:00Z"), ahora, 48)).toBe("Venció hace 1 día");
  });
});

describe("fecha corta", () => {
  it("muestra día, mes y hora en la zona del comercio", () => {
    expect(fechaCorta(new Date("2026-12-15T16:02:00Z"), "America/El_Salvador")).toBe("15 dic 10:02");
  });
});
