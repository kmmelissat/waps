import { and, eq } from "drizzle-orm";
import writeExcelFile from "write-excel-file/node";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { cargaInicial, comercio, existencia, producto, unidad } from "@/datos/esquema";
import { completarImei } from "@/dominio/imei";
import { leerLibro } from "@/servidor/carga/leer-libro";
import type { SesionUsuario } from "@/servidor/auth";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { leerArchivoDeCarga, previsualizarCarga, confirmarCarga, filasDeCarga, descargarErroresDeCarga, descargarPlantillaDeCarga, aceptarSucursalesDeCarga, resumenPorSucursalDeCarga } = await import("@/servidor/acciones/carga");
const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

function configuracionDePrueba(cambios: Record<string, unknown> = {}) {
  return esquemaConfiguracionComercio.parse({
    ...configuracionTiendaCelulares,
    sucursales: [
      { codigo: "centro", nombre: "Centro", variantes: ["Sucursal Centro"] },
      { codigo: "norte", nombre: "Norte" },
    ],
    categorias: [
      {
        codigo: "equipos",
        nombre: "Equipos",
        rastreo: "por_unidad",
        identificador: { etiqueta: "IMEI", validacion: "imei" },
        grados: ["Like New", "Bueno"],
        campos: [{ clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false }],
      },
      { codigo: "accesorios", nombre: "Accesorios", rastreo: "por_cantidad", campos: [{ clave: "compatibilidad", etiqueta: "Compatibilidad", tipo: "texto", obligatorio: false, unico: false }] },
    ],
    carga: {},
    ...cambios,
  });
}

async function guardarConfiguracion(cambios: Record<string, unknown> = {}) {
  await db.delete(comercio);
  const configuracion = configuracionDePrueba(cambios);
  await db.insert(comercio).values({ nombre: configuracion.nombre, moneda: configuracion.moneda, localidad: configuracion.localidad, zonaHoraria: configuracion.zonaHoraria, configuracion });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await guardarConfiguracion();
  sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
});
afterAll(async () => {
  await conexion.end();
});

type Celda = string | number | null;
interface HojaDePrueba {
  readonly nombre: string;
  readonly filas: readonly (readonly Celda[])[];
}

async function bytesDeLibro(hojas: readonly HojaDePrueba[]): Promise<Uint8Array<ArrayBuffer>> {
  const datos = hojas.map((hoja) => ({
    sheet: hoja.nombre,
    data: hoja.filas.map((fila) => fila.map((celda) => (celda === null ? null : typeof celda === "number" ? { value: celda, type: Number } : { value: celda, type: String }))),
  }));
  return new Uint8Array(await writeExcelFile(datos).toArrayBuffer());
}

function formulario(bytes: Uint8Array<ArrayBuffer>, elecciones?: unknown, nombre = "inventario.xlsx"): FormData {
  const datos = new FormData();
  datos.append("archivo", new File([bytes], nombre, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  if (elecciones !== undefined) {
    datos.append("elecciones", JSON.stringify(elecciones));
  }
  return datos;
}

const imeiA = completarImei("35000000000011");
const imeiB = completarImei("35000000000012");

const encabezadosDeEquipos = ["SKU", "Producto", "IMEI", "Condición", "Grado", "Sucursal", "Costo", "Precio", "Marca"];
const encabezadosDeAccesorios = ["SKU", "Producto", "Sucursal", "Cantidad", "Costo", "Precio"];

const hojaDeEquipos: HojaDePrueba = {
  nombre: "Equipos",
  filas: [
    encabezadosDeEquipos,
    ["TEL-1", "Teléfono Alfa", imeiA, "nuevo", null, "Centro", "410.00", "589.00", "Marca Uno"],
    ["TEL-1", "Teléfono Alfa", imeiB, "nuevo", null, "Norte", "410.00", "589.00", "Marca Uno"],
    ["TEL-1", "Teléfono Alfa", "35000000000011", "nuevo", null, "Norte", "410.00", "589.00", "Marca Uno"],
    ["TEL-2", "Teléfono Beta", completarImei("35000000000013"), "usado", null, "Centro", "300.00", "420.00", "Marca Uno"],
  ],
};
const hojaDeAccesorios: HojaDePrueba = {
  nombre: "Accesorios",
  filas: [
    encabezadosDeAccesorios,
    ["ACC-9", "Cargador de 20 W", "Centro", 25, "4.50", "9.99"],
    ["ACC-9", "Cargador de 20 W", "Norte", "12.5", "4.50", "9.99"],
    ["TOTAL", null, null, 37, null, null],
  ],
};
const elecciones = [
  { hoja: "Equipos", categoria: "equipos" },
  { hoja: "Accesorios", categoria: "accesorios" },
];

async function revisada(sobre: readonly HojaDePrueba[] = [hojaDeEquipos, hojaDeAccesorios]) {
  const resultado = await previsualizarCarga(formulario(await bytesDeLibro(sobre), elecciones));
  if (!resultado.ok) throw new Error(`no se revisó: ${resultado.error} ${resultado.detalle ?? ""}`);
  return resultado.datos;
}

describe("quién puede cargar", () => {
  it("sin sesión no se puede nada", async () => {
    sesion.actual = null;
    const bytes = await bytesDeLibro([hojaDeEquipos]);
    expect(await leerArchivoDeCarga(formulario(bytes))).toMatchObject({ ok: false, error: "sin_sesion" });
    expect(await previsualizarCarga(formulario(bytes, elecciones))).toMatchObject({ ok: false, error: "sin_sesion" });
    expect(await confirmarCarga({ cargaId: crypto.randomUUID() })).toMatchObject({ ok: false, error: "sin_sesion" });
    expect(await descargarPlantillaDeCarga({})).toMatchObject({ ok: false, error: "sin_sesion" });
  });

  it("la sucursal no carga: ninguna acción la acepta", async () => {
    const datos = await revisada();
    sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [e.centroId] };
    const bytes = await bytesDeLibro([hojaDeEquipos]);
    expect(await leerArchivoDeCarga(formulario(bytes))).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await previsualizarCarga(formulario(bytes, elecciones))).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await confirmarCarga({ cargaId: datos.cargaId })).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await filasDeCarga({ cargaId: datos.cargaId, filtro: "todas", desde: 0 })).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await descargarErroresDeCarga({ cargaId: datos.cargaId })).toMatchObject({ ok: false, error: "no_autorizado" });
    expect(await descargarPlantillaDeCarga({})).toMatchObject({ ok: false, error: "no_autorizado" });
  });
});

describe("leer el archivo", () => {
  it("propone la categoría de cada hoja, sus columnas y cuántas filas trae", async () => {
    const resultado = await leerArchivoDeCarga(formulario(await bytesDeLibro([hojaDeEquipos, hojaDeAccesorios])));
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.nombreArchivo).toBe("inventario.xlsx");
    expect(resultado.datos.yaCargado).toBeNull();
    expect(resultado.datos.categorias.map((categoria) => categoria.codigo)).toEqual(["equipos", "accesorios"]);
    const [equipos, accesorios] = resultado.datos.hojas;
    expect(equipos).toMatchObject({ nombre: "Equipos", categoria: "equipos", estado: "lista", filasDeDatos: 4, faltan: [] });
    expect(equipos?.columnas.map((columna) => columna.clave)).toEqual(["sku", "producto", "imei", "condicion", "grado", "sucursal", "costo", "precio", "marca"]);
    expect(accesorios).toMatchObject({ nombre: "Accesorios", categoria: "accesorios", estado: "lista", filasDeDatos: 3 });
  });

  it("ofrece por hoja las columnas posibles con su nombre y si son obligatorias, para el menú de emparejar", async () => {
    const resultado = await leerArchivoDeCarga(formulario(await bytesDeLibro([hojaDeEquipos, { ...hojaDeAccesorios, nombre: "Hoja1" }])));
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const [equipos, sinCategoria] = resultado.datos.hojas;
    expect(equipos?.definiciones).toEqual(expect.arrayContaining([{ clave: "producto", etiqueta: "Producto", obligatoria: true }, { clave: "imei", etiqueta: "IMEI", obligatoria: true }, { clave: "precio", etiqueta: "Precio", obligatoria: false }]));
    expect(sinCategoria?.definiciones).toEqual([]);
  });

  it("una hoja con un nombre desconocido pide que se elija la categoría", async () => {
    const resultado = await leerArchivoDeCarga(formulario(await bytesDeLibro([{ ...hojaDeEquipos, nombre: "Hoja1" }])));
    expect(resultado.ok && resultado.datos.hojas[0]).toMatchObject({ nombre: "Hoja1", categoria: null, estado: "sin_categoria", columnas: [] });
  });

  it("con la categoría elegida propone las columnas y avisa las que faltan", async () => {
    const sinCosto = { ...hojaDeAccesorios, filas: hojaDeAccesorios.filas.map((fila) => [fila[0] ?? null, fila[1] ?? null, fila[2] ?? null, fila[3] ?? null]) };
    const resultado = await leerArchivoDeCarga(formulario(await bytesDeLibro([sinCosto]), [{ hoja: "Accesorios", categoria: "accesorios" }]));
    expect(resultado.ok && resultado.datos.hojas[0]).toMatchObject({ estado: "faltan_columnas", faltan: ["costo"] });
  });

  it("una hoja sin encabezados conocidos lo dice", async () => {
    const resultado = await leerArchivoDeCarga(formulario(await bytesDeLibro([{ nombre: "Equipos", filas: [["a", "b"], ["c", "d"]] }])));
    expect(resultado.ok && resultado.datos.hojas[0]).toMatchObject({ estado: "sin_encabezados" });
  });

  it("rechaza lo que no es un .xlsx, lo roto y lo demasiado grande", async () => {
    const texto = new TextEncoder().encode("SKU,IMEI\n");
    expect(await leerArchivoDeCarga(formulario(texto, undefined, "inventario.xlsx"))).toMatchObject({ ok: false, error: "rechazado", detalle: "no_es_xlsx" });
    expect(await leerArchivoDeCarga(formulario(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6, 7, 8])))).toMatchObject({ ok: false, error: "rechazado", detalle: "ilegible" });
    await guardarConfiguracion({ carga: { maximoDeBytes: 100 } });
    expect(await leerArchivoDeCarga(formulario(await bytesDeLibro([hojaDeEquipos])))).toMatchObject({ ok: false, error: "rechazado", detalle: "demasiado_grande" });
  });

  it("sin archivo es una entrada inválida", async () => {
    expect(await leerArchivoDeCarga(new FormData())).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("avisa que el archivo ya se cargó cuando coincide con una carga aplicada", async () => {
    const bytes = await bytesDeLibro([hojaDeEquipos, hojaDeAccesorios]);
    const previa = await previsualizarCarga(formulario(bytes, elecciones));
    if (!previa.ok) throw new Error("no se revisó");
    expect((await confirmarCarga({ cargaId: previa.datos.cargaId })).ok).toBe(true);
    const resultado = await leerArchivoDeCarga(formulario(bytes));
    expect(resultado.ok && resultado.datos.yaCargado).toMatchObject({ nombreArchivo: "inventario.xlsx" });
  });
});

describe("revisar sin guardar", () => {
  it("cuenta todas las filas, no toca el inventario y deja un borrador", async () => {
    const datos = await revisada();
    expect(datos.resumen).toMatchObject({ leidas: 7, listas: 3, conAviso: 0, conError: 3, ignoradas: 1, entran: 3, noEntran: 3, productosNuevos: 2 });
    expect(datos.resumen.listas + datos.resumen.conAviso + datos.resumen.conError + datos.resumen.porConfirmar + datos.resumen.ignoradas).toBe(datos.resumen.leidas);
    expect(await db.select().from(unidad)).toHaveLength(0);
    const [carga] = await db.select().from(cargaInicial);
    expect(carga).toMatchObject({ estado: "borrador", nombreArchivo: "inventario.xlsx" });
    const creados = await db.select().from(producto).where(eq(producto.sku, "TEL-1"));
    expect(creados).toHaveLength(0);
  });

  it("devuelve las sucursales del comercio con su nombre para mostrar las sugeridas", async () => {
    const datos = await revisada();
    expect(datos.sucursales.length).toBeGreaterThan(0);
    for (const sucursal of datos.sucursales) {
      expect(typeof sucursal.codigo).toBe("string");
      expect(typeof sucursal.nombre).toBe("string");
      expect(sucursal.nombre.length).toBeGreaterThan(0);
    }
  });

  it("se puede revisar dos veces el mismo archivo, como al volver a las columnas y continuar", async () => {
    const primera = await revisada();
    const segunda = await revisada();
    expect(segunda.resumen).toEqual(primera.resumen);
  });

  it("pide la categoría de todas las hojas", async () => {
    const bytes = await bytesDeLibro([hojaDeEquipos, hojaDeAccesorios]);
    const resultado = await previsualizarCarga(formulario(bytes, [{ hoja: "Equipos", categoria: "equipos" }]));
    expect(resultado).toMatchObject({ ok: false, error: "rechazado", detalle: "hoja_sin_categoria" });
  });

  it("rechaza una categoría que el comercio no tiene", async () => {
    const bytes = await bytesDeLibro([hojaDeEquipos]);
    const resultado = await previsualizarCarga(formulario(bytes, [{ hoja: "Equipos", categoria: "no_existe" }]));
    expect(resultado).toMatchObject({ ok: false, error: "rechazado", detalle: "hoja_sin_categoria" });
  });

  it("rechaza las columnas obligatorias que faltan", async () => {
    const sinCosto = { ...hojaDeAccesorios, filas: hojaDeAccesorios.filas.map((fila) => fila.slice(0, 4)) };
    const resultado = await previsualizarCarga(formulario(await bytesDeLibro([sinCosto]), [{ hoja: "Accesorios", categoria: "accesorios" }]));
    expect(resultado).toMatchObject({ ok: false, error: "rechazado", detalle: "faltan_columnas" });
  });

  it("rechaza un archivo con más filas que el límite del comercio", async () => {
    await guardarConfiguracion({ carga: { maximoDeFilas: 3 } });
    const resultado = await previsualizarCarga(formulario(await bytesDeLibro([hojaDeEquipos]), [{ hoja: "Equipos", categoria: "equipos" }]));
    expect(resultado).toMatchObject({ ok: false, error: "rechazado", detalle: "demasiadas_filas" });
  });

  it("rechaza un archivo sin filas de datos", async () => {
    const resultado = await previsualizarCarga(formulario(await bytesDeLibro([{ nombre: "Accesorios", filas: [encabezadosDeAccesorios] }]), [{ hoja: "Accesorios", categoria: "accesorios" }]));
    expect(resultado).toMatchObject({ ok: false, error: "rechazado", detalle: "sin_filas" });
  });

  it("las elecciones mal escritas son una entrada inválida", async () => {
    const bytes = await bytesDeLibro([hojaDeEquipos]);
    const datos = formulario(bytes);
    datos.append("elecciones", "esto no es json");
    expect(await previsualizarCarga(datos)).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("las filas guardadas se pueden filtrar por estado y paginar, con su número de fila del Excel", async () => {
    const { cargaId } = await revisada();
    const errores = await filasDeCarga({ cargaId, filtro: "errores", desde: 0 });
    expect(errores.ok).toBe(true);
    if (!errores.ok) return;
    expect(errores.datos.total).toBe(3);
    expect(errores.datos.filas.map((fila) => `${fila.hoja}:${String(fila.numero)}`)).toEqual(["Accesorios:3", "Equipos:4", "Equipos:5"]);
    expect(errores.datos.filas.every((fila) => fila.estado === "error" && fila.problemas.some((problema) => problema.nivel === "error"))).toBe(true);
    const todas = await filasDeCarga({ cargaId, filtro: "todas", desde: 5, limite: 5 });
    expect(todas.ok && todas.datos.filas).toHaveLength(2);
    expect(todas.ok && todas.datos.total).toBe(7);
  });
});

describe("vista previa, resumen y búsqueda", () => {
  it("leer el archivo devuelve las primeras filas de cada hoja, también sin categoría", async () => {
    const resultado = await leerArchivoDeCarga(formulario(await bytesDeLibro([hojaDeEquipos, { ...hojaDeAccesorios, nombre: "Hoja1" }])));
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const [equipos, sinCategoria] = resultado.datos.hojas;
    expect(equipos?.primerasFilas.map((fila) => fila.numero)).toEqual([2, 3, 4, 5]);
    expect(equipos?.primerasFilas[0]?.celdas.slice(0, 3)).toEqual(["TEL-1", "Teléfono Alfa", imeiA]);
    expect(sinCategoria?.primerasFilas.map((fila) => fila.numero)).toEqual([1, 2, 3, 4]);
  });

  it("resume por sucursal y producto solo lo que entra, con el valor al costo ya formateado", async () => {
    const { cargaId } = await revisada();
    const resultado = await resumenPorSucursalDeCarga({ cargaId });
    expect(resultado.ok && resultado.datos).toMatchObject({
      equipos: 2,
      unidades: 25,
      costo: "$932.50",
      sucursales: [
        { nombre: "Centro", equipos: 1, unidades: 25, costo: "$522.50", productos: [{ sku: "ACC-9", unidades: 25, costo: "$112.50" }, { sku: "TEL-1", equipos: 1, costo: "$410.00" }] },
        { nombre: "Norte", equipos: 1, unidades: 0, costo: "$410.00" },
      ],
    });
  });

  it("el resumen incluye las sucursales que el dueño aceptó", async () => {
    const hoja: HojaDePrueba = { nombre: "Accesorios", filas: [encabezadosDeAccesorios, ["ACC-9", "Cargador de 20 W", "Centrro", 2, "4.50", "9.99"]] };
    const previa = await previsualizarCarga(formulario(await bytesDeLibro([hoja]), [{ hoja: "Accesorios", categoria: "accesorios" }]));
    if (!previa.ok) throw new Error("no se revisó");
    const { cargaId } = previa.datos;
    expect((await resumenPorSucursalDeCarga({ cargaId }))).toMatchObject({ ok: true, datos: { unidades: 0, sucursales: [] } });
    await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] });
    expect((await resumenPorSucursalDeCarga({ cargaId }))).toMatchObject({ ok: true, datos: { unidades: 2, sucursales: [{ nombre: "Centro" }] } });
  });

  it("busca las filas por IMEI, SKU o nombre, junto con el filtro y por partes", async () => {
    const { cargaId } = await revisada();
    const numeros = async (busqueda: string, filtro: "todas" | "errores" = "todas", desde = 0, limite = 20) => {
      const resultado = await filasDeCarga({ cargaId, filtro, desde, limite, busqueda });
      if (!resultado.ok) throw new Error("no se buscó");
      return { total: resultado.datos.total, filas: resultado.datos.filas.map((fila) => `${fila.hoja}:${String(fila.numero)}`) };
    };
    expect(await numeros(imeiB)).toEqual({ total: 1, filas: ["Equipos:3"] });
    expect(await numeros("acc-9")).toEqual({ total: 2, filas: ["Accesorios:2", "Accesorios:3"] });
    expect(await numeros("telefono alfa", "errores")).toEqual({ total: 1, filas: ["Equipos:4"] });
    expect(await numeros("teléfono", "todas", 2, 1)).toMatchObject({ total: 4, filas: ["Equipos:4"] });
    expect(await numeros("no existe")).toEqual({ total: 0, filas: [] });
  });

  it("el resumen es solo del dueño y de una carga que existe", async () => {
    const { cargaId } = await revisada();
    expect(await resumenPorSucursalDeCarga({ cargaId: crypto.randomUUID() })).toMatchObject({ ok: false, detalle: "no_encontrado" });
    sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [e.centroId] };
    expect(await resumenPorSucursalDeCarga({ cargaId })).toMatchObject({ ok: false, error: "no_autorizado" });
  });
});

describe("confirmar", () => {
  it("guarda solo las filas buenas, crea los productos y deja la carga aplicada", async () => {
    const { cargaId } = await revisada();
    const resultado = await confirmarCarga({ cargaId });
    expect(resultado.ok && resultado.datos).toMatchObject({ entran: 3, noEntran: 3, productosCreados: 2, equipos: 2, porCantidad: 1 });
    expect(await db.select().from(unidad).where(eq(unidad.identificador, imeiA))).toHaveLength(1);
    expect(await db.select().from(unidad).where(eq(unidad.identificador, imeiB))).toHaveLength(1);
    expect(await db.select().from(producto).where(eq(producto.sku, "TEL-2"))).toHaveLength(0);
    const [cargador] = await db.select().from(producto).where(eq(producto.sku, "ACC-9"));
    const [stock] = await db.select().from(existencia).where(and(eq(existencia.productoId, cargador?.id ?? ""), eq(existencia.sucursalId, e.centroId)));
    expect(stock?.cantidad).toBe(25);
    const [carga] = await db.select().from(cargaInicial);
    expect(carga?.estado).toBe("aplicada");
  });

  it("confirmar dos veces aplica una sola", async () => {
    const { cargaId } = await revisada();
    const resultados = await Promise.all([confirmarCarga({ cargaId }), confirmarCarga({ cargaId })]);
    expect(resultados.filter((resultado) => resultado.ok)).toHaveLength(1);
    expect(resultados.find((resultado) => !resultado.ok)).toMatchObject({ error: "rechazado", detalle: "ya_aplicada" });
    expect(await db.select().from(unidad)).toHaveLength(2);
  });

  it("no deja revisar de nuevo un archivo que ya se aplicó", async () => {
    const bytes = await bytesDeLibro([hojaDeEquipos, hojaDeAccesorios]);
    const primera = await previsualizarCarga(formulario(bytes, elecciones));
    if (!primera.ok) throw new Error("no se revisó");
    await confirmarCarga({ cargaId: primera.datos.cargaId });
    expect(await previsualizarCarga(formulario(bytes, elecciones))).toMatchObject({ ok: false, error: "rechazado", detalle: "ya_cargado" });
  });

  it("una carga que no existe es no_encontrado", async () => {
    expect(await confirmarCarga({ cargaId: crypto.randomUUID() })).toMatchObject({ ok: false, error: "rechazado", detalle: "no_encontrado" });
  });

  it("un id mal escrito es una entrada inválida", async () => {
    expect(await confirmarCarga({ cargaId: "no-es-un-id" })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });

  it("si un IMEI se registró entre la revisión y la confirmación, la carga se detiene y se vuelve a revisar", async () => {
    const { cargaId } = await revisada();
    await db.insert(unidad).values({ productoId: e.equipoId, sucursalId: e.centroId, identificador: imeiA, condicion: "nuevo", costoCentavos: 100 });
    expect(await confirmarCarga({ cargaId })).toMatchObject({ ok: false, error: "rechazado", detalle: "la_revision_cambio" });
    expect(await db.select().from(unidad)).toHaveLength(1);
    const [carga] = await db.select().from(cargaInicial);
    expect(carga?.estado).toBe("borrador");
  });
});

describe("aceptar sucursales sugeridas", () => {
  const hojaConSugerida: HojaDePrueba = {
    nombre: "Accesorios",
    filas: [
      encabezadosDeAccesorios,
      ["ACC-9", "Cargador de 20 W", "Centrro", 25, "4.50", "9.99"],
      ["ACC-8", "Funda", "Nortee", 10, "2.00", "5.00"],
      ["ACC-7", "Cable", "Norte", 5, "1.00", "3.00"],
    ],
  };

  async function conSugeridas() {
    const resultado = await previsualizarCarga(formulario(await bytesDeLibro([hojaConSugerida]), [{ hoja: "Accesorios", categoria: "accesorios" }]));
    if (!resultado.ok) throw new Error(`no se revisó: ${resultado.error} ${resultado.detalle ?? ""}`);
    return resultado.datos;
  }

  it("las sugeridas quedan por confirmar y no entran hasta que el dueño las acepta", async () => {
    const datos = await conSugeridas();
    expect(datos.resumen).toMatchObject({ porConfirmar: 2, entran: 1 });
    expect(datos.sucursalesPorConfirmar).toEqual([
      { texto: "Centrro", sucursal: "centro", filas: 1 },
      { texto: "Nortee", sucursal: "norte", filas: 1 },
    ]);
    const confirmada = await confirmarCarga({ cargaId: datos.cargaId });
    expect(confirmada.ok && confirmada.datos).toMatchObject({ entran: 1, noEntran: 2 });
  });

  it("al aceptar una sucursal sus filas pasan a listas con el aviso de confirmada, sin volver a subir el archivo", async () => {
    const { cargaId } = await conSugeridas();
    const resultado = await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] });
    expect(resultado.ok && resultado.datos.resumen).toMatchObject({ porConfirmar: 1, entran: 2, noEntran: 1 });
    expect(resultado.ok && resultado.datos.sucursalesPorConfirmar).toEqual([{ texto: "Nortee", sucursal: "norte", filas: 1 }]);
    const pendientes = await filasDeCarga({ cargaId, filtro: "por_confirmar", desde: 0 });
    expect(pendientes.ok && pendientes.datos.filas.map((fila) => fila.valores.sucursal)).toEqual(["Nortee"]);
    const listas = await filasDeCarga({ cargaId, filtro: "listas", desde: 0 });
    expect(listas.ok && listas.datos.filas.some((fila) => fila.valores.sucursal === "Centrro" && fila.problemas.some((problema) => problema.codigo === "sucursal_confirmada"))).toBe(true);
  });

  it("las aceptaciones se acumulan y al confirmar la carga guarda en la sucursal elegida", async () => {
    const { cargaId } = await conSugeridas();
    await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] });
    const segunda = await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Nortee", sucursal: "norte" }] });
    expect(segunda.ok && segunda.datos.resumen).toMatchObject({ porConfirmar: 0, entran: 3, noEntran: 0 });
    const confirmada = await confirmarCarga({ cargaId });
    expect(confirmada.ok && confirmada.datos).toMatchObject({ entran: 3, noEntran: 0 });
    const [cargador] = await db.select().from(producto).where(eq(producto.sku, "ACC-9"));
    const [stock] = await db.select().from(existencia).where(and(eq(existencia.productoId, cargador?.id ?? ""), eq(existencia.sucursalId, e.centroId)));
    expect(stock?.cantidad).toBe(25);
  });

  it("aceptar no depende de mayúsculas ni de espacios de más", async () => {
    const { cargaId } = await conSugeridas();
    const resultado = await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "  CENTRRO ", sucursal: "centro" }] });
    expect(resultado.ok && resultado.datos.resumen.porConfirmar).toBe(1);
  });

  it("rechaza una sucursal que el comercio no tiene y no cambia nada", async () => {
    const { cargaId } = await conSugeridas();
    expect(await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "no_existe" }] })).toMatchObject({ ok: false, error: "rechazado", detalle: "sucursal_desconocida" });
    const pendientes = await filasDeCarga({ cargaId, filtro: "por_confirmar", desde: 0 });
    expect(pendientes.ok && pendientes.datos.total).toBe(2);
  });

  it("solo el dueño acepta", async () => {
    const { cargaId } = await conSugeridas();
    sesion.actual = { id: e.usuarioId, nombre: "S", rol: "sucursal", sucursalesIds: [e.centroId] };
    expect(await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] })).toMatchObject({ ok: false, error: "no_autorizado" });
    sesion.actual = null;
    expect(await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] })).toMatchObject({ ok: false, error: "sin_sesion" });
  });

  it("una carga que no existe es no_encontrado y una ya aplicada no se toca", async () => {
    expect(await aceptarSucursalesDeCarga({ cargaId: crypto.randomUUID(), aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] })).toMatchObject({ ok: false, error: "rechazado", detalle: "no_encontrado" });
    const { cargaId } = await conSugeridas();
    await confirmarCarga({ cargaId });
    expect(await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [{ texto: "Centrro", sucursal: "centro" }] })).toMatchObject({ ok: false, error: "rechazado", detalle: "no_es_borrador" });
  });

  it("pide al menos una aceptación", async () => {
    const { cargaId } = await conSugeridas();
    expect(await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [] })).toMatchObject({ ok: false, error: "entrada_invalida" });
  });
});

describe("archivos para descargar", () => {
  it("el archivo de errores trae solo las filas con error, en el orden de la plantilla y con el problema al final", async () => {
    const { cargaId } = await revisada();
    const resultado = await descargarErroresDeCarga({ cargaId });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    expect(resultado.datos.nombreDeArchivo).toBe("inventario-errores.xlsx");
    const libro = await leerLibro(Buffer.from(resultado.datos.contenidoBase64, "base64"), { maximoDeBytes: 1024 * 1024 });
    expect(libro.ok).toBe(true);
    if (!libro.ok) return;
    const equipos = libro.hojas.find((hoja) => hoja.nombre === "Equipos");
    expect(equipos?.celdas[0]).toEqual(["SKU", "Producto", "IMEI", "Condición", "Grado", "Sucursal", "Costo", "Precio", "Marca", "Problema"]);
    expect(equipos?.celdas).toHaveLength(3);
    expect(equipos?.celdas[1]?.[2]).toBe("35000000000011");
    expect(equipos?.celdas[1]?.[9]).not.toBe("");
    const accesorios = libro.hojas.find((hoja) => hoja.nombre === "Accesorios");
    expect(accesorios?.celdas[1]?.slice(0, 5)).toEqual(["ACC-9", "Cargador de 20 W", "Norte", "12.5", "4.50"]);
  });

  it("sin errores el archivo trae solo los encabezados", async () => {
    const { cargaId } = await revisada([{ ...hojaDeAccesorios, filas: hojaDeAccesorios.filas.slice(0, 2) }]);
    const resultado = await descargarErroresDeCarga({ cargaId });
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const libro = await leerLibro(Buffer.from(resultado.datos.contenidoBase64, "base64"), { maximoDeBytes: 1024 * 1024 });
    expect(libro.ok && libro.hojas[0]?.celdas).toHaveLength(1);
  });

  it("la plantilla sale de la configuración: una hoja por categoría, sus listas y sus instrucciones", async () => {
    const resultado = await descargarPlantillaDeCarga({});
    expect(resultado.ok).toBe(true);
    if (!resultado.ok) return;
    const libro = await leerLibro(Buffer.from(resultado.datos.contenidoBase64, "base64"), { maximoDeBytes: 1024 * 1024 });
    expect(libro.ok).toBe(true);
    if (!libro.ok) return;
    expect(libro.hojas.map((hoja) => hoja.nombre)).toEqual(["Equipos", "Accesorios", "Listas", "Instrucciones"]);
    expect(libro.hojas[0]?.celdas[0]).toEqual(["SKU", "Producto", "IMEI", "Condición", "Grado", "Sucursal", "Costo", "Precio", "Marca"]);
    expect(libro.hojas[1]?.celdas[0]).toEqual(["SKU", "Producto", "Sucursal", "Cantidad", "Costo", "Precio", "Compatibilidad"]);
    const listas = libro.hojas[2]?.celdas.flat() ?? [];
    expect(listas).toEqual(expect.arrayContaining(["Centro", "Norte", "nuevo", "usado", "Like New", "Bueno"]));
  });

  it("la plantilla vuelve a leerse sin problemas con la lectura de la carga", async () => {
    const resultado = await descargarPlantillaDeCarga({});
    if (!resultado.ok) throw new Error("no se generó");
    const lectura = await leerArchivoDeCarga(formulario(new Uint8Array(Buffer.from(resultado.datos.contenidoBase64, "base64"))));
    expect(lectura.ok && lectura.datos.hojas.filter((hoja) => hoja.categoria !== null).map((hoja) => [hoja.nombre, hoja.estado])).toEqual([
      ["Equipos", "sin_filas"],
      ["Accesorios", "sin_filas"],
    ]);
  });
});
