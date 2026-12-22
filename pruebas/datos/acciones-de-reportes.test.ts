import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido } from "@/datos/pedidos/crear";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { diaLocal } from "@/dominio/zona-horaria";
import { leerLibro } from "@/servidor/carga/leer-libro";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { reporteDeVentas, descargarReporteDeVentas } = await import("@/servidor/acciones/reportes");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  for (const sucursalId of [e.centroId, e.norteId]) {
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId, cantidad: cantidadPositiva(100), costoUnitarioCentavos: centavosNoNegativos(200) });
  }
});
afterAll(async () => {
  await conexion.end();
});

const comoDueno = () => {
  sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
};

async function venta(sucursalId: string, cantidad: number, cancelar = false) {
  const creado = await crearPedido(db, {
    sucursalId,
    clienteNombre: "Cliente",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(cantidad) }],
    ahora: new Date(),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  if (cancelar) await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "cancelado", usuarioId: null, soloDesde: "cualquiera" });
}

const hoy = () => diaLocal(new Date(), "America/El_Salvador");

describe("reporte de ventas", () => {
  it("solo el dueño lo ve", async () => {
    expect(await reporteDeVentas({})).toEqual({ ok: false, error: "sin_sesion" });
    expect(await descargarReporteDeVentas({})).toEqual({ ok: false, error: "sin_sesion" });
    for (const rol of ["sucursal", "repartidor"] as const) {
      sesion.actual = { id: e.usuarioId, nombre: "X", rol, sucursalesIds: [e.centroId] };
      expect(await reporteDeVentas({})).toEqual({ ok: false, error: "no_autorizado" });
      expect(await descargarReporteDeVentas({})).toEqual({ ok: false, error: "no_autorizado" });
    }
  });

  it("sin fechas muestra los últimos 30 días con ventas, costo, ganancia y margen ya escritos", async () => {
    await venta(e.centroId, 2);
    await venta(e.norteId, 1);
    await venta(e.norteId, 5, true);
    comoDueno();
    const resultado = await reporteDeVentas({});
    if (!resultado.ok) throw new Error(resultado.error);
    const r = resultado.datos;
    expect(r.rango.hasta).toBe(hoy());
    expect(r.aviso).toBeNull();
    expect(r.atajos.map((atajo) => atajo.clave)).toEqual(["7-dias", "30-dias", "este-mes", "mes-pasado"]);
    expect(r.porDia).toHaveLength(30);
    expect(r.cifras).toEqual({ ventas: "$15.00", costo: "$6.00", ganancia: "$9.00", margen: "60 %", pedidos: 2, unidades: 3 });
    expect(r.porSucursal.map((fila) => [fila.nombre, fila.ventas, fila.ganancia, fila.margen])).toEqual([["Sucursal Centro", "$10.00", "$6.00", "60 %"], ["Sucursal Norte", "$5.00", "$3.00", "60 %"]]);
    expect(r.porCategoria.map((fila) => fila.nombre)).toEqual(["Accesorios"]);
    expect(r.masVendidos[0]).toMatchObject({ nombre: "Cable USB-C", unidades: 3 });
    expect(r.sucursales.map((s) => s.nombre).sort()).toEqual(["Sucursal Centro", "Sucursal Norte"]);
  });

  it("filtra por sucursal y ignora una sucursal que no existe", async () => {
    await venta(e.centroId, 2);
    await venta(e.norteId, 1);
    comoDueno();
    const centro = await reporteDeVentas({ sucursalId: e.centroId });
    expect(centro.ok && centro.datos.cifras.ventas).toBe("$10.00");
    expect(centro.ok && centro.datos.sucursalElegida).toBe(e.centroId);
    const rara = await reporteDeVentas({ sucursalId: "00000000-0000-4000-8000-000000000000" });
    expect(rara.ok && rara.datos.cifras.ventas).toBe("$15.00");
    expect(rara.ok && rara.datos.sucursalElegida).toBe("");
    expect((await reporteDeVentas({ sucursalId: "no-es-uuid" })).ok).toBe(true);
  });

  it("filtra por fechas y un rango sin ventas sale en ceros, no con error", async () => {
    await venta(e.centroId, 2);
    comoDueno();
    const vacio = await reporteDeVentas({ desde: "2020-01-01", hasta: "2020-01-10" });
    if (!vacio.ok) throw new Error(vacio.error);
    expect(vacio.datos.cifras).toEqual({ ventas: "$0.00", costo: "$0.00", ganancia: "$0.00", margen: "—", pedidos: 0, unidades: 0 });
    expect(vacio.datos.porDia).toHaveLength(10);
    expect(vacio.datos.masVendidos).toEqual([]);
    const hoyMismo = await reporteDeVentas({ desde: hoy(), hasta: hoy() });
    expect(hoyMismo.ok && hoyMismo.datos.cifras.ventas).toBe("$10.00");
  });

  it("unas fechas inválidas no rompen: avisa y usa los últimos 30 días", async () => {
    comoDueno();
    const resultado = await reporteDeVentas({ desde: "mañana", hasta: "2026-12-01" });
    expect(resultado.ok && resultado.datos.aviso).toMatch(/válidas/);
    expect(resultado.ok && resultado.datos.porDia).toHaveLength(30);
  });

  it("las barras del gráfico van de 0 a 100 según el mejor día", async () => {
    await venta(e.centroId, 2);
    comoDueno();
    const resultado = await reporteDeVentas({});
    if (!resultado.ok) throw new Error(resultado.error);
    expect(Math.max(...resultado.datos.porDia.map((dia) => dia.altura))).toBe(100);
    expect(resultado.datos.porDia.at(-1)?.altura).toBe(100);
    expect(resultado.datos.porDia[0]?.altura).toBe(0);
  });

  it("el Excel trae una hoja por desglose con las mismas cifras", async () => {
    await venta(e.centroId, 2);
    await venta(e.norteId, 1);
    comoDueno();
    const resultado = await descargarReporteDeVentas({});
    if (!resultado.ok) throw new Error(resultado.error);
    expect(resultado.datos.nombreDeArchivo).toMatch(/^reporte-de-ventas_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.xlsx$/);
    const libro = await leerLibro(Buffer.from(resultado.datos.contenidoBase64, "base64"), { maximoDeBytes: 1024 * 1024 });
    if (!libro.ok) throw new Error(libro.motivo);
    expect(libro.hojas.map((hoja) => hoja.nombre)).toEqual(["Resumen", "Por día", "Por sucursal", "Por categoría", "Por producto"]);
    const hoja = (nombre: string) => libro.hojas.find((h) => h.nombre === nombre)?.celdas ?? [];
    const resumen = new Map(hoja("Resumen").map((fila) => [fila[0], fila[1]]));
    expect(Number(resumen.get("Ventas"))).toBe(15);
    expect(Number(resumen.get("Costo"))).toBe(6);
    expect(Number(resumen.get("Ganancia"))).toBe(9);
    expect(Number(resumen.get("Margen"))).toBeCloseTo(0.6);
    expect(hoja("Por día")).toHaveLength(31);
    expect(hoja("Por sucursal").map((fila) => fila[0])).toEqual(["Sucursal", "Sucursal Centro", "Sucursal Norte"]);
    expect(hoja("Por producto")[1]?.slice(0, 2)).toEqual(["ACC-1", "Cable USB-C"]);
  });

  it("el Excel respeta las fechas y la sucursal del filtro", async () => {
    await venta(e.centroId, 2);
    await venta(e.norteId, 1);
    comoDueno();
    const resultado = await descargarReporteDeVentas({ desde: hoy(), hasta: hoy(), sucursalId: e.norteId });
    if (!resultado.ok) throw new Error(resultado.error);
    expect(resultado.datos.nombreDeArchivo).toBe(`reporte-de-ventas_${hoy()}_${hoy()}.xlsx`);
    const libro = await leerLibro(Buffer.from(resultado.datos.contenidoBase64, "base64"), { maximoDeBytes: 1024 * 1024 });
    if (!libro.ok) throw new Error(libro.motivo);
    const resumen = new Map((libro.hojas.find((h) => h.nombre === "Resumen")?.celdas ?? []).map((fila) => [fila[0], fila[1]]));
    expect(Number(resumen.get("Ventas"))).toBe(5);
    expect(resumen.get("Sucursal")).toBe("Sucursal Norte");
  });
});
