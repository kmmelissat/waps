import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { detectarPropuestas, type EntradaDelAgente, type ExistenciaEvaluada } from "@/dominio/agente/detectores";
import { esquemaPropuesta, type Propuesta } from "@/dominio/agente/propuestas";
import { centavos } from "@/dominio/dinero";
import { evaluarQuiebre } from "@/dominio/quiebres";

interface DatosDeFila {
  readonly productoId?: string;
  readonly sucursalId?: string;
  readonly disponible: number;
  readonly unidadesVendidas?: number;
  readonly diasDeHistorial?: number;
  readonly enCamino?: number;
  readonly origen?: ExistenciaEvaluada["regla"]["origen"];
}

function fila(datos: DatosDeFila): ExistenciaEvaluada {
  const productoId = datos.productoId ?? "p1";
  const sucursalId = datos.sucursalId ?? "centro";
  return {
    productoId,
    producto: `Producto ${productoId}`,
    sucursalId,
    sucursal: `Sucursal ${sucursalId}`,
    disponible: datos.disponible,
    enCamino: datos.enCamino ?? 0,
    regla: { origen: datos.origen ?? "producto" },
    evaluacion: evaluarQuiebre({
      disponible: datos.disponible,
      unidadesVendidas: datos.unidadesVendidas ?? 28,
      diasDeVentana: 28,
      diasDeHistorial: datos.diasDeHistorial ?? 60,
      diasDeEntregaProveedor: 7,
      reserva: 2,
      diasDeCobertura: 14,
    }),
  };
}

const suministro = { proveedor: { id: "prov", nombre: "Distribuidora" }, costoUnitario: centavos(1000) };

function detectar(cambios: Partial<EntradaDelAgente>): readonly Propuesta[] {
  return detectarPropuestas({
    existencias: [],
    suministros: new Map([
      ["p1", suministro],
      ["p2", suministro],
    ]),
    pedidosAtrasados: [],
    discrepancias: [],
    presupuestoDeCompras: centavos(500_000),
    ...cambios,
  });
}

describe("compras", () => {
  it("propone comprar lo sugerido por el quiebre, con el costo calculado", () => {
    expect(detectar({ existencias: [fila({ disponible: 6 })] })).toEqual([
      {
        tipo: "compra",
        productoId: "p1",
        producto: "Producto p1",
        sucursalId: "centro",
        sucursal: "Sucursal centro",
        cantidad: 17,
        proveedorId: "prov",
        proveedor: "Distribuidora",
        costoUnitario: 1000,
        costoTotal: 17_000,
        disponible: 6,
        enCamino: 0,
        puntoDeReorden: 9,
        diasQueAlcanza: 6,
      },
    ]);
  });

  it("no propone nada cuando hay stock suficiente", () => {
    expect(detectar({ existencias: [fila({ disponible: 30 })] })).toEqual([]);
  });

  it("descuenta lo que ya viene en camino", () => {
    expect(detectar({ existencias: [fila({ disponible: 1, enCamino: 3 })] })).toMatchObject([{ tipo: "compra", cantidad: 19 }]);
    expect(detectar({ existencias: [fila({ disponible: 1, enCamino: 9 })] })).toEqual([]);
  });

  it("con presupuesto en cero avisa y no calcula ningún monto", () => {
    const resultado = detectar({ existencias: [fila({ disponible: 6 })], presupuestoDeCompras: centavos(0) });
    expect(resultado).toEqual([{ tipo: "aviso", motivo: "presupuesto", productoId: "p1", producto: "Producto p1", sucursalId: "centro", sucursal: "Sucursal centro", disponible: 6 }]);
  });

  it("un costo en cero tampoco compra sin presupuesto", () => {
    const suministros = new Map([["p1", { ...suministro, costoUnitario: centavos(0) }]]);
    expect(detectar({ existencias: [fila({ disponible: 6 })], suministros, presupuestoDeCompras: centavos(0) })).toMatchObject([{ tipo: "aviso", motivo: "presupuesto" }]);
  });

  it("el presupuesto se gasta primero en lo más urgente y lo que no cabe es aviso", () => {
    const resultado = detectar({
      existencias: [fila({ productoId: "p1", disponible: 6 }), fila({ productoId: "p2", disponible: 0 })],
      presupuestoDeCompras: centavos(23_000),
    });
    expect(resultado).toMatchObject([
      { tipo: "compra", productoId: "p2", cantidad: 23 },
      { tipo: "aviso", motivo: "presupuesto", productoId: "p1" },
    ]);
  });
});

describe("faltan datos", () => {
  const faltan = (cambios: Partial<EntradaDelAgente>): readonly (readonly string[])[] =>
    detectar(cambios).flatMap((propuesta): (readonly string[])[] => (propuesta.tipo === "aviso" && propuesta.motivo === "faltan_datos" ? propuesta.items.map((item) => item.faltan) : [[propuesta.tipo]]));

  it("junta todos los faltantes en un solo aviso, del más urgente al menos urgente", () => {
    const resultado = detectar({
      existencias: [
        fila({ productoId: "p3", disponible: 5, origen: "defecto" }),
        fila({ productoId: "p1", disponible: 0, origen: "defecto" }),
        fila({ productoId: "p2", disponible: 0, diasDeHistorial: 0 }),
        fila({ productoId: "p4", sucursalId: "norte", disponible: 0, origen: "defecto" }),
      ],
      suministros: new Map(),
    });
    const avisos = resultado.flatMap((propuesta) => (propuesta.tipo === "aviso" && propuesta.motivo === "faltan_datos" ? [propuesta] : []));
    expect(avisos).toHaveLength(1);
    expect(avisos[0]?.items.map((item) => `${item.productoId}|${item.sucursalId}`)).toEqual([
      "p1|centro",
      "p4|norte",
      "p3|centro",
      "p2|centro",
    ]);
    expect(resultado.every((propuesta) => esquemaPropuesta.safeParse(propuesta).success)).toBe(true);
  });

  it("sin faltantes no emite ningún aviso de datos", () => {
    expect(faltan({ existencias: [fila({ disponible: 50 })] })).toEqual([]);
  });

  it("sin proveedor ni costo no inventa una compra", () => {
    expect(faltan({ existencias: [fila({ disponible: 0 })], suministros: new Map() })).toEqual([["proveedor", "costo"]]);
    expect(faltan({ existencias: [fila({ disponible: 0 })], suministros: new Map([["p1", { ...suministro, costoUnitario: null }]]) })).toEqual([["costo"]]);
  });

  it("sin historial avisa", () => {
    expect(faltan({ existencias: [fila({ disponible: 0, diasDeHistorial: 0 })] })).toEqual([["historial_de_ventas"]]);
  });

  it("sin regla de reorden avisa y no propone compra ni traslado", () => {
    const existencias = [fila({ disponible: 0, origen: "defecto" }), fila({ sucursalId: "norte", disponible: 100, origen: "defecto" })];
    expect(faltan({ existencias })).toEqual([["regla_de_reorden"]]);
  });
});

describe("traslados", () => {
  it("usa el sobrante de otra sucursal antes de comprar y deja al origen sobre su reorden", () => {
    const existencias = [fila({ disponible: 0 }), fila({ sucursalId: "norte", disponible: 100 })];
    expect(detectar({ existencias })).toEqual([
      {
        tipo: "traslado",
        productoId: "p1",
        producto: "Producto p1",
        origenId: "norte",
        origen: "Sucursal norte",
        destinoId: "centro",
        destino: "Sucursal centro",
        cantidad: 23,
        disponibleOrigen: 100,
        puntoDeReordenOrigen: 9,
        disponibleDestino: 0,
        puntoDeReordenDestino: 9,
      },
    ]);
  });

  it("si el sobrante no alcanza para salir del reorden, compra el resto", () => {
    const existencias = [fila({ disponible: 0 }), fila({ sucursalId: "norte", disponible: 15 })];
    expect(detectar({ existencias })).toMatchObject([
      { tipo: "traslado", cantidad: 5 },
      { tipo: "compra", cantidad: 18 },
    ]);
  });

  it("no reparte dos veces el mismo sobrante", () => {
    const existencias = [fila({ disponible: 0 }), fila({ sucursalId: "sur", disponible: 0 }), fila({ sucursalId: "norte", disponible: 33 })];
    const traslados = detectar({ existencias }).filter((propuesta) => propuesta.tipo === "traslado");
    expect(traslados.map((traslado) => traslado.cantidad)).toEqual([23]);
  });

  it("no traslada desde una sucursal sin historial", () => {
    const existencias = [fila({ disponible: 0 }), fila({ sucursalId: "norte", disponible: 100, diasDeHistorial: 0 })];
    expect(detectar({ existencias }).map((propuesta) => propuesta.tipo)).toEqual(["compra", "aviso"]);
  });
});

describe("discrepancias y pedidos atrasados", () => {
  it("un producto que no cuadra solo recibe un aviso, en ninguna sucursal se propone nada", () => {
    const resultado = detectar({
      existencias: [fila({ disponible: 0 }), fila({ sucursalId: "norte", disponible: 100 })],
      discrepancias: [
        { productoId: "p1", producto: "Producto p1" },
        { productoId: "p1", producto: "Producto p1" },
      ],
    });
    expect(resultado).toEqual([{ tipo: "aviso", motivo: "inventario_no_cuadra", productoId: "p1", producto: "Producto p1" }]);
  });

  it("cada pedido atrasado sale como aviso", () => {
    const pedido = { pedidoId: "ped1", codigo: "P-ABC234", sucursalId: "centro", sucursal: "Sucursal centro", clase: "pagado_sin_preparar", horas: 30 } as const;
    expect(detectar({ pedidosAtrasados: [pedido] })).toEqual([{ tipo: "aviso", motivo: "pedido_atrasado", ...pedido }]);
  });
});

const datosDeFila = fc.record({
  productoId: fc.constantFrom("p1", "p2", "p3"),
  sucursalId: fc.constantFrom("centro", "norte", "sur"),
  disponible: fc.integer({ min: 0, max: 500 }),
  unidadesVendidas: fc.integer({ min: 0, max: 500 }),
  diasDeHistorial: fc.integer({ min: 0, max: 90 }),
  enCamino: fc.integer({ min: 0, max: 50 }),
  origen: fc.constantFrom("producto", "categoria", "proveedor", "defecto"),
});

const escenario = fc.record({
  filas: fc.uniqueArray(datosDeFila, { selector: (datos) => `${datos.productoId}|${datos.sucursalId}`, maxLength: 9 }),
  presupuesto: fc.integer({ min: 0, max: 2_000_000 }),
  descuadrados: fc.subarray(["p1", "p2", "p3"]),
});

function correr(datos: { filas: DatosDeFila[]; presupuesto: number; descuadrados: string[] }) {
  const existencias = datos.filas.map(fila);
  const propuestas = detectar({
    existencias,
    presupuestoDeCompras: centavos(datos.presupuesto),
    discrepancias: datos.descuadrados.map((productoId) => ({ productoId, producto: productoId })),
  });
  return { existencias, propuestas };
}

describe("propiedades de las propuestas", () => {
  it("todas cumplen el esquema y las cantidades son enteras y positivas", () => {
    fc.assert(
      fc.property(escenario, (datos) => {
        for (const propuesta of correr(datos).propuestas) {
          expect(esquemaPropuesta.parse(propuesta)).toEqual(propuesta);
          if (propuesta.tipo !== "aviso") {
            expect(Number.isSafeInteger(propuesta.cantidad)).toBe(true);
            expect(propuesta.cantidad).toBeGreaterThan(0);
          }
        }
      }),
    );
  });

  it("los traslados de un origen, sumados, nunca lo dejan bajo su punto de reorden", () => {
    fc.assert(
      fc.property(escenario, (datos) => {
        const { existencias, propuestas } = correr(datos);
        for (const origen of existencias) {
          const sale = propuestas.reduce((total, propuesta) => total + (propuesta.tipo === "traslado" && propuesta.productoId === origen.productoId && propuesta.origenId === origen.sucursalId ? propuesta.cantidad : 0), 0);
          if (sale > 0) {
            expect(origen.disponible - sale).toBeGreaterThan(origen.evaluacion.puntoDeReorden ?? Number.POSITIVE_INFINITY);
          }
        }
      }),
    );
  });

  it("las compras nunca pasan del presupuesto y ningún producto descuadrado recibe acciones", () => {
    fc.assert(
      fc.property(escenario, (datos) => {
        const { propuestas } = correr(datos);
        const gasto = propuestas.reduce((total, propuesta) => total + (propuesta.tipo === "compra" ? propuesta.costoTotal : 0), 0);
        expect(gasto).toBeLessThanOrEqual(datos.presupuesto);
        for (const propuesta of propuestas) {
          if (propuesta.tipo !== "aviso") {
            expect(datos.descuadrados).not.toContain(propuesta.productoId);
          }
        }
      }),
    );
  });

  it("el orden en que llegan las filas no cambia el resultado", () => {
    fc.assert(
      fc.property(escenario, (datos) => {
        expect(correr({ ...datos, filas: [...datos.filas].reverse() }).propuestas).toEqual(correr(datos).propuestas);
      }),
    );
  });
});
