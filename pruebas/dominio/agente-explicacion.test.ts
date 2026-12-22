import { describe, expect, it } from "vitest";
import { explicarPropuesta } from "@/dominio/agente/explicacion";

const compra = {
  tipo: "compra",
  productoId: "p1",
  producto: "Cargador",
  sucursalId: "s1",
  sucursal: "Centro",
  cantidad: 17,
  proveedorId: "prov",
  proveedor: "Distribuidora",
  costoUnitario: 1000,
  costoTotal: 17_000,
  disponible: 6,
  enCamino: 0,
  puntoDeReorden: 9,
  diasQueAlcanza: 6.4,
} as const;

describe("explicación de plantilla", () => {
  it("explica una compra con las cifras del código", () => {
    expect(explicarPropuesta(compra)).toBe("Comprar 17 de Cargador para Centro a Distribuidora, por $170.00. Disponible: 6; punto de reorden: 9. Alcanza para 6 días.");
  });

  it("menciona lo que viene en camino y omite los días si no hay ventas", () => {
    expect(explicarPropuesta({ ...compra, enCamino: 2, diasQueAlcanza: null })).toBe("Comprar 17 de Cargador para Centro a Distribuidora, por $170.00. Disponible: 6; punto de reorden: 9. En camino: 2.");
  });

  it("explica un traslado", () => {
    expect(
      explicarPropuesta({ tipo: "traslado", productoId: "p1", producto: "Cargador", origenId: "s2", origen: "Norte", destinoId: "s1", destino: "Centro", cantidad: 5, disponibleOrigen: 15, puntoDeReordenOrigen: 9, disponibleDestino: 0, puntoDeReordenDestino: 9 }),
    ).toBe("Trasladar 5 de Cargador de Norte a Centro. Centro tiene 0 (reorden: 9) y Norte tiene 15 (reorden: 9).");
  });

  it("los avisos dicen qué pasa y qué debe hacer el dueño", () => {
    const base = { tipo: "aviso", productoId: "p1", producto: "Cargador", sucursalId: "s1", sucursal: "Centro" } as const;
    const item = { productoId: "p1", producto: "Cargador", sucursalId: "s1", sucursal: "Centro", faltan: ["proveedor" as const, "costo" as const] };
    expect(explicarPropuesta({ tipo: "aviso", motivo: "faltan_datos", items: [item] })).toBe("Faltan datos de Cargador en Centro: proveedor y costo. ¿Puedes completarlos?");
    expect(
      explicarPropuesta({
        tipo: "aviso",
        motivo: "faltan_datos",
        items: [item, { ...item, productoId: "p2", producto: "Funda", faltan: ["regla_de_reorden" as const] }, { ...item, productoId: "p3", producto: "Cable", sucursal: "Norte", faltan: ["historial_de_ventas" as const] }],
      }),
    ).toBe("Faltan datos en 3 productos, del más urgente al menos urgente: Cargador en Centro (proveedor y costo); Funda en Centro (regla de reorden); Cable en Norte (historial de ventas). ¿Puedes completarlos?");
    const muchos = Array.from({ length: 8 }, (_, indice) => ({ ...item, productoId: `p${indice}`, producto: `Producto ${indice}`, faltan: ["costo" as const] }));
    expect(explicarPropuesta({ tipo: "aviso", motivo: "faltan_datos", items: muchos })).toContain("y 3 más");
    expect(explicarPropuesta({ ...base, motivo: "presupuesto", disponible: 0 })).toBe("Cargador en Centro necesita reposición (disponible: 0), pero la compra no cabe en el presupuesto.");
    expect(explicarPropuesta({ tipo: "aviso", motivo: "inventario_no_cuadra", productoId: "p1", producto: "Cargador" })).toBe(
      "Las existencias de Cargador no cuadran con sus movimientos. Revísalo: mientras tanto no propongo compras ni traslados.",
    );
  });

  it("describe cada clase de pedido atrasado", () => {
    const base = { tipo: "aviso", motivo: "pedido_atrasado", pedidoId: "ped1", codigo: "P-ABC234", sucursalId: "s1", sucursal: "Centro" } as const;
    expect(explicarPropuesta({ ...base, clase: "sin_pagar_por_vencer", horas: 40 })).toBe("El pedido P-ABC234 de Centro sigue sin pagar y está por vencer (40 h).");
    expect(explicarPropuesta({ ...base, clase: "pagado_sin_preparar", horas: 30 })).toBe("El pedido P-ABC234 de Centro está pagado y sin preparar (30 h).");
    expect(explicarPropuesta({ ...base, clase: "entrega_sin_asignar", horas: 5 })).toBe("El pedido P-ABC234 de Centro tiene la entrega sin repartidor (5 h).");
    expect(explicarPropuesta({ ...base, clase: "entrega_fallida", horas: 2 })).toBe("La entrega del pedido P-ABC234 de Centro falló (2 h).");
  });
});
