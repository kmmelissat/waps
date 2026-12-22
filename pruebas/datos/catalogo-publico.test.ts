import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { pedido, producto } from "@/datos/esquema";
import { listarColeccion } from "@/datos/inventario/catalogo";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { buscarEnLaTienda, categoriasDeLaTienda, catalogoDeLaTienda, destacadosDeLaTienda, sucursalesDeLaTienda, vitrinasDeLaTienda } = await import(
  "@/servidor/acciones/tienda"
);
const { crearPedidoDeSucursal } = await import("@/servidor/acciones/pedidos");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

async function stock(productoId: string, sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), costoUnitarioCentavos: centavosNoNegativos(100) });
}

async function unidad(productoId: string, sucursalId: string) {
  const resultado = await registrarEntradaDeUnidad(db, {
    productoId,
    sucursalId,
    identificador: identificadorUnico(),
    condicion: "nuevo",
    costoCentavos: centavosNoNegativos(10_000),
  });
  if (!resultado.ok) throw new Error("no se registró la unidad");
  return resultado.unidadId;
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
});
afterAll(async () => {
  await conexion.end();
});

describe("catálogo público", () => {
  it("no necesita sesión", async () => {
    const categorias = await categoriasDeLaTienda({});
    expect(categorias.ok).toBe(true);
    expect((await sucursalesDeLaTienda({})).ok).toBe(true);
  });

  it("lista las categorías con cuántos productos tienen y cuántos hay hoy", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    const resultado = await categoriasDeLaTienda({});
    expect(resultado.ok && resultado.datos.map((c) => [c.codigo, c.productos, c.disponibles])).toEqual([
      ["accesorios", 1, 1],
      ["equipos", 1, 0],
    ]);
  });

  it("una categoría solo muestra productos de ella", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    await unidad(e.equipoId, e.centroId);
    const accesorios = await catalogoDeLaTienda({ categoria: "accesorios" });
    const equipos = await catalogoDeLaTienda({ categoria: "equipos" });
    expect(accesorios.ok && accesorios.datos.productos.map((p) => p.id)).toEqual([e.accesorioId]);
    expect(equipos.ok && equipos.datos.productos.map((p) => p.id)).toEqual([e.equipoId]);
  });

  it("una categoría que no existe se rechaza", async () => {
    expect(await catalogoDeLaTienda({ categoria: "no_existe" })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });

  it("no ofrece productos inactivos", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.accesorioId));
    const accesorios = await catalogoDeLaTienda({ categoria: "accesorios" });
    expect(accesorios.ok && accesorios.datos.productos).toEqual([]);
  });

  it("'solo disponible hoy' no deja pasar lo que no tiene existencias en la sucursal elegida", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    await unidad(e.equipoId, e.norteId);
    const enCentro = await catalogoDeLaTienda({ categoria: "equipos", sucursalId: e.centroId, soloDisponibleHoy: true });
    expect(enCentro.ok && enCentro.datos.productos).toEqual([]);
    const enNorte = await catalogoDeLaTienda({ categoria: "equipos", sucursalId: e.norteId, soloDisponibleHoy: true });
    expect(enNorte.ok && enNorte.datos.productos.map((p) => p.id)).toEqual([e.equipoId]);
    const sinSucursal = await catalogoDeLaTienda({ categoria: "equipos", soloDisponibleHoy: true });
    expect(sinSucursal.ok && sinSucursal.datos.productos.map((p) => p.id)).toEqual([e.equipoId]);
  });

  it("sin el filtro muestra lo agotado, marcado como agotado, y distingue otra sucursal", async () => {
    await stock(e.accesorioId, e.norteId, 3);
    const enCentro = await catalogoDeLaTienda({ categoria: "accesorios", sucursalId: e.centroId });
    expect(enCentro.ok && enCentro.datos.productos[0]?.disponibilidad).toBe("otra_sucursal");
    const enNorte = await catalogoDeLaTienda({ categoria: "accesorios", sucursalId: e.norteId });
    expect(enNorte.ok && enNorte.datos.productos[0]?.disponibilidad).toBe("hoy_aqui");
    const equipos = await catalogoDeLaTienda({ categoria: "equipos" });
    expect(equipos.ok && equipos.datos.productos[0]?.disponibilidad).toBe("agotado");
  });

  it("lo reservado no cuenta como disponible y al vencer el pedido vuelve a aparecer", async () => {
    await stock(e.accesorioId, e.centroId, 2);
    sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
    const creado = await crearPedidoDeSucursal({
      sucursalId: e.centroId,
      clienteNombre: "Ana",
      lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: 2 }],
    });
    expect(creado.ok).toBe(true);
    sesion.actual = null;
    const reservado = await catalogoDeLaTienda({ categoria: "accesorios", sucursalId: e.centroId, soloDisponibleHoy: true });
    expect(reservado.ok && reservado.datos.productos).toEqual([]);

    await db.update(pedido).set({ creadoEn: new Date(Date.now() - 49 * 3_600_000) });
    const vencido = await catalogoDeLaTienda({ categoria: "accesorios", sucursalId: e.centroId, soloDisponibleHoy: true });
    expect(vencido.ok && vencido.datos.productos.map((p) => p.id)).toEqual([e.accesorioId]);
  });

  it("muestra el precio ya formateado y calculado por el servidor", async () => {
    await stock(e.accesorioId, e.centroId, 1);
    const resultado = await catalogoDeLaTienda({ categoria: "accesorios" });
    expect(resultado.ok && resultado.datos.productos[0]?.precio).toBe("$5.00");
  });

  it("carga de 12 en 12 sin repetir ni saltar productos", async () => {
    const nombres = Array.from({ length: 30 }, (_, i) => `Funda ${String(i).padStart(2, "0")}`);
    const creados = await db
      .insert(producto)
      .values(nombres.map((nombre, i) => ({ categoriaId: e.categoriaAccesoriosId, sku: `F-${i}`, nombre, precioCentavos: 1000 })))
      .returning({ id: producto.id });
    expect(creados).toHaveLength(30);
    const vistos: string[] = [];
    let despuesDe: { nombre: string; id: string } | undefined;
    let partes = 0;
    for (;;) {
      const parte = await catalogoDeLaTienda({ categoria: "accesorios", ...(despuesDe === undefined ? {} : { despuesDe }) });
      if (!parte.ok) throw new Error("falló una parte");
      partes += 1;
      expect(parte.datos.productos.length).toBeLessThanOrEqual(12);
      expect(parte.datos.total).toBe(31);
      vistos.push(...parte.datos.productos.map((p) => p.id));
      if (parte.datos.siguiente === null) break;
      despuesDe = parte.datos.siguiente;
    }
    expect(partes).toBe(3);
    expect(new Set(vistos).size).toBe(31);
    expect(vistos).toHaveLength(31);
  });

  it("los destacados son productos con existencias hoy, de categorías distintas primero", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    await unidad(e.equipoId, e.centroId);
    const resultado = await destacadosDeLaTienda({});
    expect(resultado.ok && resultado.datos.map((p) => p.id).sort()).toEqual([e.accesorioId, e.equipoId].sort());
  });

  it("las sucursales públicas traen nombre, dirección y horario", async () => {
    const resultado = await sucursalesDeLaTienda({});
    expect(resultado.ok && resultado.datos.map((s) => s.nombre).sort()).toEqual(["Sucursal Centro", "Sucursal Norte"]);
  });
});

describe("búsqueda pública", () => {
  it("encuentra por nombre sin distinguir mayúsculas ni pedir sesión", async () => {
    const resultado = await buscarEnLaTienda({ texto: "usb" });
    expect(resultado.ok && resultado.datos.productos.map((p) => p.id)).toEqual([e.accesorioId]);
    const otra = await buscarEnLaTienda({ texto: "ALFA" });
    expect(otra.ok && otra.datos.productos.map((p) => p.id)).toEqual([e.equipoId]);
  });

  it("encuentra por SKU y por nombre de categoría", async () => {
    const porSku = await buscarEnLaTienda({ texto: "eq-1" });
    expect(porSku.ok && porSku.datos.productos.map((p) => p.id)).toEqual([e.equipoId]);
    const porCategoria = await buscarEnLaTienda({ texto: "accesorios" });
    expect(porCategoria.ok && porCategoria.datos.productos.map((p) => p.id)).toEqual([e.accesorioId]);
  });

  it("no encuentra nada que no exista y trata % y _ como letras", async () => {
    const nada = await buscarEnLaTienda({ texto: "zzzz" });
    expect(nada.ok && nada.datos.productos).toEqual([]);
    const comodin = await buscarEnLaTienda({ texto: "%" });
    expect(comodin.ok && comodin.datos.productos).toEqual([]);
    const guion = await buscarEnLaTienda({ texto: "_" });
    expect(guion.ok && guion.datos.productos).toEqual([]);
  });

  it("no ofrece productos inactivos", async () => {
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.accesorioId));
    const resultado = await buscarEnLaTienda({ texto: "usb" });
    expect(resultado.ok && resultado.datos.productos).toEqual([]);
  });

  it("rechaza un texto vacío o demasiado largo", async () => {
    expect((await buscarEnLaTienda({ texto: "   " })).ok).toBe(false);
    expect((await buscarEnLaTienda({ texto: "a".repeat(81) })).ok).toBe(false);
  });

  it("trae la disponibilidad de cada resultado", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    const resultado = await buscarEnLaTienda({ texto: "usb" });
    expect(resultado.ok && resultado.datos.productos.map((p) => p.disponibilidad)).toEqual(["hoy"]);
  });
});

describe("vitrinas de la portada", () => {
  it("trae como máximo cuatro productos por categoría y el total", async () => {
    await db.insert(producto).values(
      ["B", "C", "D", "E", "F"].map((letra) => ({ categoriaId: e.categoriaAccesoriosId, sku: `ACC-${letra}`, nombre: `Funda ${letra}`, precioCentavos: 900 })),
    );
    const resultado = await vitrinasDeLaTienda({});
    const accesorios = resultado.ok ? resultado.datos.find((v) => v.categoria.codigo === "accesorios") : undefined;
    expect(accesorios?.total).toBe(6);
    expect(accesorios?.productos).toHaveLength(4);
  });

  it("deja fuera las categorías sin productos", async () => {
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.equipoId));
    const resultado = await vitrinasDeLaTienda({});
    expect(resultado.ok && resultado.datos.map((v) => v.categoria.codigo)).toEqual(["accesorios"]);
  });
});

describe("colecciones de la portada", () => {
  async function crear(nombre: string, sku: string, precioCentavos: number, categoriaId = e.categoriaAccesoriosId) {
    const [fila] = await db.insert(producto).values({ categoriaId, sku, nombre, precioCentavos }).returning({ id: producto.id });
    if (fila === undefined) throw new Error("no se creó el producto");
    return fila.id;
  }

  it("precioHasta trae solo lo que cuesta hasta ese precio, de menor a mayor, y el precio más bajo", async () => {
    await crear("Cable", "COL-1", 1500);
    await crear("Cargador", "COL-2", 4000);
    await crear("Audífonos", "COL-3", 25_000);
    const resultado = await listarColeccion(db, { tipo: "precioHasta", centavos: 20_000 }, 10, new Date());
    const nombres = resultado.productos.map((p) => p.nombre);
    expect(nombres).toEqual(expect.arrayContaining(["Cable", "Cargador"]));
    expect(nombres).not.toContain("Audífonos");
    const precios = resultado.productos.map((p) => p.precioCentavos);
    expect(precios).toEqual([...precios].sort((a, b) => a - b));
    expect(precios.every((precio) => precio <= 20_000)).toBe(true);
    expect(resultado.desdeCentavos).toBe(precios[0]);
  });

  it("modelos pone primero el número más alto del nombre", async () => {
    await crear("iPhone 16 128 GB", "COL-I16", 80_000, e.categoriaEquiposId);
    await crear("iPhone 17 128 GB", "COL-I17", 90_000, e.categoriaEquiposId);
    await crear("Funda iPhone", "COL-F", 1000);
    const resultado = await listarColeccion(db, { tipo: "modelos", texto: "iphone" }, 10, new Date());
    expect(resultado.productos.map((p) => p.nombre)).toEqual(["iPhone 17 128 GB", "iPhone 16 128 GB"]);
  });

  it("condicion trae solo los productos con una unidad disponible en esa condición", async () => {
    const conUsado = await crear("Equipo usado", "COL-U", 50_000, e.categoriaEquiposId);
    const soloNuevo = await crear("Equipo nuevo", "COL-N", 60_000, e.categoriaEquiposId);
    await registrarEntradaDeUnidad(db, { productoId: conUsado, sucursalId: e.centroId, identificador: identificadorUnico(), condicion: "usado", costoCentavos: centavosNoNegativos(100) });
    await registrarEntradaDeUnidad(db, { productoId: soloNuevo, sucursalId: e.centroId, identificador: identificadorUnico(), condicion: "nuevo", costoCentavos: centavosNoNegativos(100) });
    const usados = await listarColeccion(db, { tipo: "condicion", condicion: "usado" }, 10, new Date());
    expect(usados.productos.map((p) => p.nombre)).toEqual(["Equipo usado"]);
    const nuevos = await listarColeccion(db, { tipo: "condicion", condicion: "nuevo" }, 10, new Date());
    expect(nuevos.productos.map((p) => p.nombre)).toContain("Equipo nuevo");
    expect(nuevos.productos.map((p) => p.nombre)).not.toContain("Equipo usado");
  });

  it("categoria y recientes dejan fuera lo inactivo y respetan el límite", async () => {
    const oculto = await crear("Oculto", "COL-O", 100);
    await db.update(producto).set({ activo: false }).where(eq(producto.id, oculto));
    await crear("Visible 1", "COL-V1", 100);
    await crear("Visible 2", "COL-V2", 100);
    const categoria = await listarColeccion(db, { tipo: "categoria", codigo: "accesorios" }, 10, new Date());
    expect(categoria.productos.map((p) => p.nombre)).not.toContain("Oculto");
    const recientes = await listarColeccion(db, { tipo: "recientes" }, 2, new Date());
    expect(recientes.productos).toHaveLength(2);
    expect(recientes.productos.map((p) => p.nombre)).not.toContain("Oculto");
  });
});
