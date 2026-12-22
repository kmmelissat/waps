import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SesionUsuario } from "@/servidor/auth";
import { campoDefinicion, pedido, pedidoLinea, producto, productoFoto, transicionDeEstado } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { crearProducto, editarProducto, datosDelFormularioDeProducto, productoParaEditar, listarProductosDelCatalogo, fichaDelProducto, subirFotoDeProducto, quitarFoto, ponerFotoPrincipal } = await import("@/servidor/acciones/productos");
const { atenderFotoDeProducto } = await import("@/servidor/foto-de-producto");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  sesion.actual = null;
  await db.insert(campoDefinicion).values([
    { categoriaId: e.categoriaEquiposId, clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true },
    { categoriaId: e.categoriaEquiposId, clave: "ram", etiqueta: "RAM (GB)", tipo: "numero", obligatorio: false },
  ]);
});
afterAll(async () => {
  await conexion.end();
});

function como(rol: SesionUsuario["rol"]) {
  sesion.actual = { id: e.usuarioId, nombre: "U", rol, sucursalesIds: [] };
}

const nuevo = (cambios: Record<string, unknown> = {}) => ({
  sku: "tel-9",
  nombre: "Teléfono Beta",
  categoriaId: e.categoriaEquiposId,
  proveedorId: e.proveedorId,
  precio: "1,299.50",
  costo: "900",
  descripcion: "  Pantalla de 6.1 pulgadas  ",
  activo: true,
  atributos: { marca: "Beta", ram: "8" },
  ...cambios,
});

async function productoPorSku(sku: string) {
  const [fila] = await db.select().from(producto).where(eq(producto.sku, sku));
  return fila;
}

describe("crearProducto", () => {
  it("solo el dueño puede", async () => {
    expect(await crearProducto(nuevo())).toEqual({ ok: false, error: "sin_sesion" });
    como("sucursal");
    expect(await crearProducto(nuevo())).toEqual({ ok: false, error: "no_autorizado" });
    expect(await productoPorSku("TEL-9")).toBeUndefined();
  });

  it("crea el producto con SKU en mayúsculas, precio en centavos y campos propios", async () => {
    como("dueno");
    const resultado = await crearProducto(nuevo());
    expect(resultado.ok).toBe(true);
    const fila = await productoPorSku("TEL-9");
    expect(fila).toMatchObject({ nombre: "Teléfono Beta", precioCentavos: 129950, costoPromedioCentavos: 90000, descripcion: "Pantalla de 6.1 pulgadas", activo: true, proveedorId: e.proveedorId, atributos: { marca: "Beta", ram: 8 } });
  });

  it("sin costo ni descripción se guardan en cero y vacío", async () => {
    como("dueno");
    await crearProducto(nuevo({ costo: "", descripcion: "" }));
    expect(await productoPorSku("TEL-9")).toMatchObject({ costoPromedioCentavos: 0, descripcion: null });
  });

  it("rechaza un costo inválido", async () => {
    como("dueno");
    expect((await crearProducto(nuevo({ costo: "barato" }))).ok).toBe(false);
  });

  it("rechaza un SKU que ya existe, sin importar mayúsculas", async () => {
    como("dueno");
    const resultado = await crearProducto(nuevo({ sku: "acc-1" }));
    expect(resultado).toEqual({ ok: false, error: "rechazado", detalle: "sku_repetido" });
  });

  it("rechaza un campo obligatorio vacío o un número inválido", async () => {
    como("dueno");
    const sinMarca = await crearProducto(nuevo({ atributos: { ram: "8" } }));
    expect(sinMarca).toMatchObject({ ok: false, error: "rechazado", detalle: "atributos_invalidos" });
    const ramMala = await crearProducto(nuevo({ atributos: { marca: "Beta", ram: "ocho" } }));
    expect(ramMala).toMatchObject({ ok: false, error: "rechazado", detalle: "atributos_invalidos" });
    expect(await productoPorSku("TEL-9")).toBeUndefined();
  });

  it("rechaza un precio inválido y una categoría que no existe", async () => {
    como("dueno");
    expect((await crearProducto(nuevo({ precio: "gratis" }))).ok).toBe(false);
    const sinCategoria = await crearProducto(nuevo({ categoriaId: "00000000-0000-4000-8000-000000000000" }));
    expect(sinCategoria).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });
});

describe("editarProducto", () => {
  it("cambia nombre, precio, proveedor, estado y campos propios", async () => {
    como("dueno");
    await crearProducto(nuevo());
    const original = await productoPorSku("TEL-9");
    const resultado = await editarProducto({
      ...nuevo({ nombre: "Teléfono Beta 2", precio: "999", activo: false, proveedorId: "", atributos: { marca: "Beta", ram: "12" } }),
      id: original?.id,
    });
    expect(resultado.ok).toBe(true);
    const fila = await productoPorSku("TEL-9");
    expect(fila).toMatchObject({ nombre: "Teléfono Beta 2", precioCentavos: 99900, activo: false, proveedorId: null, atributos: { marca: "Beta", ram: 12 } });
  });

  it("no deja repetir el SKU de otro producto, pero sí conservar el propio", async () => {
    como("dueno");
    await crearProducto(nuevo());
    const original = await productoPorSku("TEL-9");
    expect(await editarProducto({ ...nuevo(), id: original?.id })).toMatchObject({ ok: true });
    expect(await editarProducto({ ...nuevo({ sku: "ACC-1" }), id: original?.id })).toEqual({ ok: false, error: "rechazado", detalle: "sku_repetido" });
  });

  it("no cambia la categoría", async () => {
    como("dueno");
    await editarProducto({ ...nuevo({ sku: "EQ-1", categoriaId: e.categoriaAccesoriosId }), id: e.equipoId });
    const [fila] = await db.select().from(producto).where(eq(producto.id, e.equipoId));
    expect(fila).toMatchObject({ categoriaId: e.categoriaEquiposId });
  });

  it("el costo solo cambia mientras el producto no tenga movimientos", async () => {
    como("dueno");
    await editarProducto({ ...nuevo({ sku: "ACC-1", costo: "2", atributos: {} }), id: e.accesorioId });
    expect((await db.select().from(producto).where(eq(producto.id, e.accesorioId)))[0]?.costoPromedioCentavos).toBe(200);
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(4), costoUnitarioCentavos: centavosNoNegativos(300) });
    await editarProducto({ ...nuevo({ sku: "ACC-1", costo: "99", atributos: {} }), id: e.accesorioId });
    const [fila] = await db.select().from(producto).where(eq(producto.id, e.accesorioId));
    expect(fila?.costoPromedioCentavos).toBe(300);
    const leido = await productoParaEditar({ id: e.accesorioId });
    expect(leido).toMatchObject({ ok: true, datos: { costoEditable: false, costo: "3.00" } });
  });

  it("un producto que no existe se rechaza", async () => {
    como("dueno");
    expect(await editarProducto({ ...nuevo(), id: "00000000-0000-4000-8000-000000000000" })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });
});

describe("listarProductosDelCatalogo", () => {
  it("solo el dueño la ve y trae también los productos desactivados", async () => {
    como("sucursal");
    expect(await listarProductosDelCatalogo({})).toEqual({ ok: false, error: "no_autorizado" });
    como("dueno");
    await crearProducto(nuevo({ activo: false }));
    const resultado = await listarProductosDelCatalogo({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.map((p) => p.sku).sort()).toEqual(["ACC-1", "EQ-1", "TEL-9"]);
    expect(resultado.datos.find((p) => p.sku === "TEL-9")).toMatchObject({ activo: false, categoria: "Equipos", precioCentavos: 129950, costoCentavos: 90000, disponibles: 0, vendidos: 0, fotoId: null });
  });

  it("cuenta lo disponible y lo vendido pagado en 30 días, sin cancelados ni ventas viejas", async () => {
    como("dueno");
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(10), costoUnitarioCentavos: centavosNoNegativos(100) });
    const venta = async (estado: string, cantidad: number, diasAtras: number) => {
      const [fila] = await db.insert(pedido).values({ codigo: `P-${Math.random().toString(36).slice(2)}`, sucursalId: e.centroId, clienteNombre: "C", estado }).returning({ id: pedido.id });
      await db.insert(pedidoLinea).values({ pedidoId: fila?.id ?? "", productoId: e.accesorioId, cantidad, precioCentavos: 500, costoCentavos: 100 });
      await db.insert(transicionDeEstado).values({ entidad: "pedido", entidadId: fila?.id ?? "", de: "reservado", a: "pagado", creadoEn: new Date(Date.now() - diasAtras * 86_400_000) });
    };
    await venta("pagado", 2, 3);
    await venta("entregado", 3, 20);
    await venta("cancelado", 5, 2);
    await venta("pagado", 7, 45);
    const resultado = await listarProductosDelCatalogo({});
    if (!resultado.ok) throw new Error("debía poder");
    expect(resultado.datos.find((p) => p.sku === "ACC-1")).toMatchObject({ disponibles: 10, vendidos: 5 });
  });
});

describe("fichaDelProducto", () => {
  it("trae existencias por sucursal, ventas de 30 días y movimientos", async () => {
    como("dueno");
    await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(6), costoUnitarioCentavos: centavosNoNegativos(100) });
    const [fila] = await db.insert(pedido).values({ codigo: "P-FICHA", sucursalId: e.centroId, clienteNombre: "C", estado: "pagado" }).returning({ id: pedido.id });
    await db.insert(pedidoLinea).values({ pedidoId: fila?.id ?? "", productoId: e.accesorioId, cantidad: 2, precioCentavos: 500, costoCentavos: 100 });
    await db.insert(transicionDeEstado).values({ entidad: "pedido", entidadId: fila?.id ?? "", de: "reservado", a: "pagado" });
    const resultado = await fichaDelProducto({ id: e.accesorioId });
    if (!resultado.ok) throw new Error("debía poder");
    expect(resultado.datos.existencias.map((x) => [x.sucursal, x.disponible])).toEqual([["Sucursal Centro", 6], ["Sucursal Norte", 0]]);
    expect(resultado.datos.ventas).toMatchObject({ unidades: 2, ingresosCentavos: 1000, recientes: [{ codigo: "P-FICHA", cantidad: 2, precioCentavos: 500 }] });
    expect(resultado.datos.movimientos).toMatchObject([{ tipo: "entrada", cantidad: 6, sucursal: "Sucursal Centro" }]);
  });

  it("solo el dueño la ve", async () => {
    como("sucursal");
    expect(await fichaDelProducto({ id: e.accesorioId })).toEqual({ ok: false, error: "no_autorizado" });
  });
});

describe("fotos del producto", () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const archivo = (bytes: Uint8Array = png, nombre = "foto.png") => new File([bytes as BlobPart], nombre, { type: "image/png" });
  const subir = (archivoASubir: File) => {
    const datos = new FormData();
    datos.set("productoId", e.accesorioId);
    datos.set("archivo", archivoASubir);
    return subirFotoDeProducto(datos);
  };

  it("el dueño sube una foto y se sirve con su tipo real", async () => {
    como("dueno");
    const resultado = await subir(archivo());
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const servida = await atenderFotoDeProducto(resultado.datos.id);
    expect(servida?.tipo).toBe("image/png");
    expect([...(servida?.contenido ?? [])]).toEqual([...png]);
  });

  it("rechaza lo que no es imagen aunque diga serlo, y la que pesa demasiado", async () => {
    como("dueno");
    const falsa = new File([new TextEncoder().encode("<svg onload=alert(1)>")], "x.png", { type: "image/png" });
    expect(await subir(falsa)).toMatchObject({ ok: false, error: "entrada_invalida" });
    const grande = new Uint8Array(4_000_001);
    grande.set(png);
    expect(await subir(archivo(grande))).toMatchObject({ ok: false, error: "entrada_invalida" });
    expect(await db.select().from(productoFoto)).toHaveLength(0);
  });

  it("un sucursal no sube y el máximo es de 8 fotos", async () => {
    como("sucursal");
    expect(await subir(archivo())).toEqual({ ok: false, error: "no_autorizado" });
    como("dueno");
    for (let i = 0; i < 8; i += 1) {
      expect((await subir(archivo())).ok).toBe(true);
    }
    expect(await subir(archivo())).toEqual({ ok: false, error: "rechazado", detalle: "demasiadas_fotos" });
  });

  it("se puede cambiar la principal y quitar una foto", async () => {
    como("dueno");
    const primera = await subir(archivo());
    const segunda = await subir(archivo());
    if (!primera.ok || !segunda.ok) throw new Error("debía poder");
    expect(await ponerFotoPrincipal({ productoId: e.accesorioId, fotoId: segunda.datos.id })).toEqual({ ok: true, datos: null });
    const ficha = await fichaDelProducto({ id: e.accesorioId });
    if (!ficha.ok) throw new Error("debía poder");
    expect(ficha.datos.fotos).toEqual([segunda.datos.id, primera.datos.id]);
    expect(await quitarFoto({ productoId: e.accesorioId, fotoId: segunda.datos.id })).toEqual({ ok: true, datos: null });
    expect(await quitarFoto({ productoId: e.accesorioId, fotoId: segunda.datos.id })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    const lista = await listarProductosDelCatalogo({});
    if (!lista.ok) throw new Error("debía poder");
    expect(lista.datos.find((p) => p.sku === "ACC-1")?.fotoId).toBe(primera.datos.id);
  });

  it("una foto que no existe no se sirve", async () => {
    expect(await atenderFotoDeProducto("00000000-0000-4000-8000-000000000000")).toBeNull();
    expect(await atenderFotoDeProducto("no-es-un-id")).toBeNull();
  });
});

describe("datos para el formulario", () => {
  it("lista categorías con sus campos y los proveedores", async () => {
    como("dueno");
    const resultado = await datosDelFormularioDeProducto({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const equipos = resultado.datos.categorias.find((c) => c.id === e.categoriaEquiposId);
    expect(equipos?.campos.map((c) => c.clave).sort()).toEqual(["marca", "ram"]);
    expect(resultado.datos.proveedores.map((p) => p.id)).toEqual([e.proveedorId]);
  });

  it("devuelve el producto con su precio en texto para editarlo", async () => {
    como("dueno");
    const resultado = await productoParaEditar({ id: e.accesorioId });
    expect(resultado).toMatchObject({ ok: true, datos: { sku: "ACC-1", nombre: "Cable USB-C", precio: "5.00", activo: true, categoriaId: e.categoriaAccesoriosId } });
  });
});
