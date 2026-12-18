import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { comercio, producto } from "@/datos/esquema";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(null) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { productoDeLaTienda } = await import("@/servidor/acciones/tienda");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

async function stock(productoId: string, sucursalId: string, cantidad: number) {
  await registrarEntradaPorCantidad(db, { productoId, sucursalId, cantidad: cantidadPositiva(cantidad), costoUnitarioCentavos: centavosNoNegativos(100) });
}

async function guardarConfiguracion(configuracion: typeof configuracionTiendaCelulares) {
  await db.insert(comercio).values({
    nombre: configuracion.nombre,
    moneda: configuracion.moneda,
    localidad: configuracion.localidad,
    zonaHoraria: configuracion.zonaHoraria,
    configuracion,
  });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

describe("ficha pública de un producto", () => {
  it("no necesita sesión y trae nombre, categoría y precio ya formateado", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    const ficha = await productoDeLaTienda({ id: e.accesorioId });
    expect(ficha.ok).toBe(true);
    if (!ficha.ok) return;
    expect(ficha.datos).toMatchObject({ id: e.accesorioId, nombre: "Cable USB-C", precio: "$5.00", categoria: { codigo: "accesorios" }, disponibilidad: "hoy" });
  });

  it("dice cuánto hay en cada sucursal y lo agotado aparece como agotado", async () => {
    await stock(e.accesorioId, e.centroId, 3);
    const ficha = await productoDeLaTienda({ id: e.accesorioId });
    expect(ficha.ok && ficha.datos.sucursales.map((s) => [s.nombre, s.disponible > 0])).toEqual([
      ["Sucursal Centro", true],
      ["Sucursal Norte", false],
    ]);
  });

  it("los equipos por unidad cuentan unidades disponibles y no ofrecen el IMEI", async () => {
    const unidad = await registrarEntradaDeUnidad(db, {
      productoId: e.equipoId,
      sucursalId: e.norteId,
      identificador: identificadorUnico(),
      condicion: "nuevo",
      costoCentavos: centavosNoNegativos(10_000),
    });
    expect(unidad.ok).toBe(true);
    const ficha = await productoDeLaTienda({ id: e.equipoId });
    expect(ficha.ok && ficha.datos.sucursales.find((s) => s.nombre === "Sucursal Norte")?.disponible).toBe(1);
    expect(JSON.stringify(ficha)).not.toMatch(/identificador|imei/i);
  });

  it("sin existencias en ninguna sucursal queda agotado", async () => {
    const ficha = await productoDeLaTienda({ id: e.accesorioId });
    expect(ficha.ok && ficha.datos.disponibilidad).toBe("agotado");
  });

  it("un producto que no existe, está inactivo o no es un id se rechaza", async () => {
    expect(await productoDeLaTienda({ id: "6f1d3c1e-0000-4000-8000-000000000000" })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    await db.update(producto).set({ activo: false }).where(eq(producto.id, e.accesorioId));
    expect(await productoDeLaTienda({ id: e.accesorioId })).toEqual({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    expect((await productoDeLaTienda({ id: "no-es-un-id" })).ok).toBe(false);
  });

  it("los datos del producto usan las etiquetas de los campos de su categoría en la configuración", async () => {
    await guardarConfiguracion(configuracionTiendaCelulares);
    await db
      .update(producto)
      .set({ atributos: { marca: "Apple", almacenamiento: "128 GB", color: "Negro", otro: "no se muestra" } })
      .where(eq(producto.id, e.equipoId));
    const ficha = await productoDeLaTienda({ id: e.equipoId });
    expect(ficha.ok && ficha.datos.datos).toEqual([
      { etiqueta: "Marca", valor: "Apple" },
      { etiqueta: "Almacenamiento", valor: "128 GB" },
      { etiqueta: "Color", valor: "Negro" },
    ]);
  });

  it("el WhatsApp sale de la configuración: con número hay enlace con el producto y sin número no hay botón", async () => {
    await guardarConfiguracion(configuracionTiendaCelulares);
    const con = await productoDeLaTienda({ id: e.accesorioId });
    expect(con.ok && con.datos.whatsapp).toMatch(/^https:\/\/wa\.me\/\d{8,15}\?text=.*Cable%20USB-C/);
    await db.delete(comercio);
    await guardarConfiguracion(configuracionComercioFicticio);
    const sin = await productoDeLaTienda({ id: e.accesorioId });
    expect(sin.ok && sin.datos.whatsapp).toBeNull();
  });
});

describe("configuración de la tienda", () => {
  it("el número de WhatsApp solo admite dígitos con código de país", () => {
    const con = (whatsapp: string) => esquemaConfiguracionComercio.safeParse({ ...configuracionTiendaCelulares, tienda: { ...configuracionTiendaCelulares.tienda, whatsapp } });
    expect(con("50377449291").success).toBe(true);
    expect(con("7744-9291").success).toBe(false);
    expect(con("+50377449291").success).toBe(false);
    expect(con("123").success).toBe(false);
  });
});
