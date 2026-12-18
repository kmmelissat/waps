import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { pedido } from "@/datos/esquema";
import { valorEnInventarioACosto } from "@/datos/inventario/consultas";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { listarPedidosPorPartes } from "@/datos/pedidos/consultas";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(10);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

async function equipoEn(sucursalId: string, costo: number): Promise<string> {
  const entrada = await registrarEntradaDeUnidad(db, { productoId: e.equipoId, sucursalId, identificador: identificadorUnico(), condicion: "nuevo", costoCentavos: centavosNoNegativos(costo) });
  if (!entrada.ok) throw new Error(entrada.motivo);
  return entrada.unidadId;
}

describe("valor del inventario a costo", () => {
  it("suma lo que cuesta lo que hay: accesorios por su costo promedio y equipos por el costo de cada unidad", async () => {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100) });
    await equipoEn(e.centroId, 15000);
    await equipoEn(e.norteId, 12000);
    expect(await valorEnInventarioACosto(db, "todas")).toBe(1000 + 15000 + 12000);
  });

  it("cuenta lo reservado, porque sigue siendo de la tienda, y deja fuera lo ya entregado", async () => {
    const unidadId = await equipoEn(e.centroId, 15000);
    await equipoEn(e.centroId, 15000);
    const creado = await crearPedido(db, { sucursalId: e.centroId, clienteNombre: "Cliente", creadoPorId: e.usuarioId, lineas: [{ tipo: "unidad", unidadId }], ahora: new Date() });
    if (!creado.ok) throw new Error(creado.motivo);
    expect(await valorEnInventarioACosto(db, "todas")).toBe(30000);
    for (const a of ["pagado", "preparado", "entregado"]) await cambiarEstadoDePedido(db, { id: creado.pedidoId, a, usuarioId: e.usuarioId, soloDesde: "cualquiera" });
    expect(await valorEnInventarioACosto(db, "todas")).toBe(15000);
  });

  it("respeta el alcance de sucursales", async () => {
    await equipoEn(e.centroId, 15000);
    await equipoEn(e.norteId, 12000);
    expect(await valorEnInventarioACosto(db, [e.norteId])).toBe(12000);
    expect(await valorEnInventarioACosto(db, [])).toBe(0);
  });
});

describe("pedidos con producto y búsqueda", () => {
  async function pedidoCon(cliente: string, lineas: { productoId: string; cantidad: number }[], sucursalId = e.centroId) {
    const creado = await crearPedido(db, {
      sucursalId,
      clienteNombre: cliente,
      creadoPorId: e.usuarioId,
      lineas: lineas.map((l) => ({ tipo: "cantidad" as const, productoId: l.productoId, cantidad: cantidadPositiva(l.cantidad) })),
      ahora: new Date(),
    });
    if (!creado.ok) throw new Error(creado.motivo);
    return creado;
  }

  beforeEach(async () => {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(100) });
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.norteId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(100) });
  });

  it("entrega el nombre de los productos con su cantidad, agrupando las unidades del mismo producto", async () => {
    const unidad1 = await equipoEn(e.centroId, 15000);
    const unidad2 = await equipoEn(e.centroId, 15000);
    const creado = await crearPedido(db, {
      sucursalId: e.centroId,
      clienteNombre: "Ana",
      creadoPorId: e.usuarioId,
      lineas: [
        { tipo: "unidad", unidadId: unidad1 },
        { tipo: "unidad", unidadId: unidad2 },
        { tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(3) },
      ],
      ahora: new Date(),
    });
    if (!creado.ok) throw new Error(creado.motivo);
    const parte = await listarPedidosPorPartes(db, { alcance: "todas", limite: 20, despuesDe: null, ahora: new Date() });
    expect(parte.filas[0]?.productos).toEqual([
      { nombre: "Teléfono Alfa", cantidad: 2 },
      { nombre: "Cable USB-C", cantidad: 3 },
    ]);
  });

  it("busca por el nombre del cliente o por el código, sin importar mayúsculas", async () => {
    const ana = await pedidoCon("Ana López", [{ productoId: e.accesorioId, cantidad: 1 }]);
    await pedidoCon("Luis Pérez", [{ productoId: e.accesorioId, cantidad: 1 }]);
    const base = { alcance: "todas" as const, limite: 20, despuesDe: null, ahora: new Date() };
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: "ana" })).filas.map((f) => f.clienteNombre)).toEqual(["Ana López"]);
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: ana.codigo.toLowerCase() })).filas.map((f) => f.codigo)).toEqual([ana.codigo]);
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: "zzz" })).filas).toEqual([]);
    expect((await listarPedidosPorPartes(db, base)).filas).toHaveLength(2);
  });

  it("trata % y _ como letras y no como comodines, y combina la búsqueda con los demás filtros", async () => {
    await pedidoCon("Ana López", [{ productoId: e.accesorioId, cantidad: 1 }]);
    const delNorte = await pedidoCon("Ana Norte", [{ productoId: e.accesorioId, cantidad: 1 }], e.norteId);
    const base = { alcance: "todas" as const, limite: 20, despuesDe: null, ahora: new Date() };
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: "%" })).filas).toEqual([]);
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: "_na" })).filas).toEqual([]);
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: "ana", sucursalId: e.norteId })).filas.map((f) => f.id)).toEqual([delNorte.pedidoId]);
    expect((await listarPedidosPorPartes(db, { ...base, busqueda: "ana", alcance: [e.centroId] })).filas).toHaveLength(1);
  });

  it("la búsqueda no cambia la paginación: la parte siguiente sigue desde donde quedó", async () => {
    for (let i = 0; i < 5; i += 1) {
      const creado = await pedidoCon(`Ana ${i}`, [{ productoId: e.accesorioId, cantidad: 1 }]);
      await db.update(pedido).set({ creadoEn: new Date(Date.now() - (i + 1) * 3_600_000) }).where(eq(pedido.id, creado.pedidoId));
    }
    const base = { alcance: "todas" as const, limite: 2, ahora: new Date(), busqueda: "ana" };
    const primera = await listarPedidosPorPartes(db, { ...base, despuesDe: null });
    const segunda = await listarPedidosPorPartes(db, { ...base, despuesDe: primera.siguiente });
    const tercera = await listarPedidosPorPartes(db, { ...base, despuesDe: segunda.siguiente });
    expect([...primera.filas, ...segunda.filas, ...tercera.filas].map((f) => f.clienteNombre)).toEqual(["Ana 0", "Ana 1", "Ana 2", "Ana 3", "Ana 4"]);
    expect(tercera.siguiente).toBeNull();
  });
});
