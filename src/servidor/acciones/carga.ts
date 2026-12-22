"use server";
import { z } from "zod";
import { definicionesDeColumnas, reglasDeCarga, sucursalesParaCarga } from "@/config/carga";
import type { ConfiguracionComercio } from "@/config/esquema-comercio";
import { aceptarSucursalesEnCarga } from "@/datos/cargas/aceptar-sucursales";
import { aplicarCarga, type HojaDeCarga } from "@/datos/cargas/aplicar";
import { crearBorradorDeCarga } from "@/datos/cargas/borrador";
import { cargaAplicadaConHuellaDeArchivo, filasDeCargaGuardada, filasQueEntran, filasQueNoEntran, obtenerCarga } from "@/datos/cargas/consultas";
import { configuracionDelComercio } from "@/datos/comercio";
import { adivinarCategoria, primerasFilas } from "@/dominio/carga-hojas";
import { resumirPorSucursalYProducto } from "@/dominio/carga-resumen";
import { claveDeComparacion } from "@/dominio/carga-texto";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { definirAccion, type ResultadoDeAccion } from "../definir-accion";
import { libroDeErrores, plantillaDeCarga } from "../carga/escribir-libro";
import { huellaDeBytes, leerLibro, type HojaLeida } from "../carga/leer-libro";
import { leerHojaConfigurada, revisarLibro, type EleccionDeHoja } from "../carga/revisar";

type FalloDeAccion = Extract<ResultadoDeAccion<never>, { readonly ok: false }>;

function rechazado(detalle: string): FalloDeAccion {
  return { ok: false, error: "rechazado", detalle };
}

const esquemaDeElecciones = z
  .string()
  .transform((texto, contexto): unknown => {
    try {
      const valor: unknown = JSON.parse(texto);
      return valor;
    } catch {
      contexto.addIssue({ code: "custom", message: "Las elecciones de hojas no son un JSON válido" });
      return z.NEVER;
    }
  })
  .pipe(z.array(z.object({ hoja: z.string().min(1), categoria: z.string().min(1).nullable(), columnas: z.array(z.string().min(1).nullable()).optional() })));

const esquemaDeArchivo = z.instanceof(File);

function hojasDeLaCarga(configuracion: ConfiguracionComercio, hojas: Readonly<Record<string, string>>): Record<string, HojaDeCarga> | null {
  const categorias = Object.entries(hojas);
  if (categorias.some(([, categoria]) => !configuracion.categorias.some((candidata) => candidata.codigo === categoria))) {
    return null;
  }
  return Object.fromEntries(categorias.map(([hoja, categoria]) => [hoja, { categoriaCodigo: categoria, reglas: reglasDeCarga(configuracion, categoria) }]));
}

type EstadoDeHoja = "lista" | "sin_categoria" | "sin_encabezados" | "faltan_columnas" | "sin_filas";

interface DefinicionOfrecida {
  readonly clave: string;
  readonly etiqueta: string;
  readonly obligatoria: boolean;
}

function definicionesOfrecidas(configuracion: ConfiguracionComercio, categoria: string): readonly DefinicionOfrecida[] {
  return definicionesDeColumnas(configuracion, categoria).map((definicion) => ({ clave: definicion.clave, etiqueta: definicion.nombres[0] ?? definicion.clave, obligatoria: definicion.obligatoria }));
}

async function leerArchivo(archivo: File, maximoDeBytes: number): Promise<{ readonly ok: true; readonly hojas: readonly HojaLeida[]; readonly huella: string } | FalloDeAccion> {
  if (archivo.size > maximoDeBytes) {
    return rechazado("demasiado_grande");
  }
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const libro = await leerLibro(bytes, { maximoDeBytes });
  return libro.ok ? { ok: true, hojas: libro.hojas, huella: huellaDeBytes(bytes) } : rechazado(libro.motivo);
}

/** Carga · Leer un archivo de Excel y proponer la categoría de cada hoja y el emparejamiento de sus columnas, sin guardar nada */
export const leerArchivoDeCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ archivo: esquemaDeArchivo, elecciones: esquemaDeElecciones.optional() }),
  async ejecutar({ entrada, db }) {
    const configuracion = await configuracionDelComercio(db);
    const archivo = await leerArchivo(entrada.archivo, configuracion.carga.maximoDeBytes);
    if (!archivo.ok) {
      return archivo;
    }
    const categorias = configuracion.categorias.map((categoria) => ({ codigo: categoria.codigo, nombre: categoria.nombre }));
    const previa = await cargaAplicadaConHuellaDeArchivo(db, archivo.huella);
    const hojas = archivo.hojas.map((hoja) => {
      const elegida: EleccionDeHoja | undefined = entrada.elecciones?.find((eleccion) => eleccion.hoja === hoja.nombre);
      const eleccion: EleccionDeHoja = { hoja: hoja.nombre, categoria: elegida === undefined ? adivinarCategoria(hoja.nombre, categorias) : elegida.categoria, columnas: elegida?.columnas };
      const { categoria, lectura } = leerHojaConfigurada(configuracion, hoja, eleccion);
      const vistaPrevia = primerasFilas(hoja.celdas, lectura?.ok === true ? lectura.filaDeEncabezados : null);
      if (categoria === null || lectura === null) {
        return { primerasFilas: vistaPrevia, nombre: hoja.nombre, categoria: null, estado: "sin_categoria" as EstadoDeHoja, filaDeEncabezados: null, columnas: [], faltan: [] as readonly string[], filasDeDatos: 0, definiciones: [] as readonly DefinicionOfrecida[] };
      }
      const definiciones = definicionesOfrecidas(configuracion, categoria);
      if (!lectura.ok) {
        return { primerasFilas: vistaPrevia, nombre: hoja.nombre, categoria, estado: "sin_encabezados" as EstadoDeHoja, filaDeEncabezados: null, columnas: [], faltan: [] as readonly string[], filasDeDatos: 0, definiciones };
      }
      const estado: EstadoDeHoja = lectura.faltan.length > 0 ? "faltan_columnas" : lectura.filas.length === 0 ? "sin_filas" : "lista";
      return { primerasFilas: vistaPrevia, nombre: hoja.nombre, categoria, estado, filaDeEncabezados: lectura.filaDeEncabezados, columnas: lectura.columnas, faltan: lectura.faltan, filasDeDatos: lectura.filas.length, definiciones };
    });
    return {
      ok: true,
      datos: {
        nombreArchivo: entrada.archivo.name,
        huellaArchivo: archivo.huella,
        yaCargado: previa === null ? null : { nombreArchivo: previa.nombreArchivo, aplicadoEn: previa.aplicadoEn?.toISOString() ?? null },
        categorias,
        limites: { maximoDeFilas: configuracion.carga.maximoDeFilas, maximoDeBytes: configuracion.carga.maximoDeBytes },
        hojas,
      },
    };
  },
});

/** Carga · Revisar un archivo de Excel con la categoría y las columnas elegidas y guardar la revisión como borrador, sin tocar el inventario */
export const previsualizarCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ archivo: esquemaDeArchivo, elecciones: esquemaDeElecciones }),
  async ejecutar({ usuario, entrada, db }) {
    const configuracion = await configuracionDelComercio(db);
    const archivo = await leerArchivo(entrada.archivo, configuracion.carga.maximoDeBytes);
    if (!archivo.ok) {
      return archivo;
    }
    const revision = await revisarLibro(db, configuracion, archivo.hojas, entrada.elecciones);
    if (!revision.ok) {
      return rechazado(revision.motivo);
    }
    const borrador = await crearBorradorDeCarga(db, {
      nombreArchivo: entrada.archivo.name,
      huellaArchivo: archivo.huella,
      huellaContenido: revision.huellaContenido,
      subidaPorId: usuario.id,
      filas: revision.filas,
      resumen: revision.resumen,
      hojas: revision.hojas,
    });
    if (!borrador.ok) {
      return rechazado(borrador.motivo);
    }
    return { ok: true, datos: { cargaId: borrador.cargaId, nombreArchivo: entrada.archivo.name, resumen: revision.resumen, hojas: revision.hojas, sucursalesPorConfirmar: revision.sucursalesPorConfirmar, sucursales: configuracion.sucursales.map((sucursal) => ({ codigo: sucursal.codigo, nombre: sucursal.nombre })) } };
  },
});

/** Carga · Ver las filas de una carga revisada, filtradas por resultado y por partes */
export const filasDeCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({
    cargaId: z.uuid(),
    filtro: z.enum(["todas", "errores", "avisos", "listas", "por_confirmar"]),
    desde: z.number().int().min(0),
    limite: z.number().int().min(1).max(100).default(20),
    busqueda: z.string().max(100).optional(),
  }),
  async ejecutar({ entrada, db }) {
    if ((await obtenerCarga(db, entrada.cargaId)) === null) {
      return rechazado("no_encontrado");
    }
    return { ok: true, datos: await filasDeCargaGuardada(db, entrada) };
  },
});

function conCostoFormateado<T extends { readonly costoCentavos: number }>({ costoCentavos, ...resto }: T): Omit<T, "costoCentavos"> & { readonly costo: string } {
  return { ...resto, costo: formatearUsd(centavos(costoCentavos)) };
}

/** Carga · Resumir por sucursal y producto las filas que entran de una carga revisada, con su valor al costo */
export const resumenPorSucursalDeCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ cargaId: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const carga = await obtenerCarga(db, entrada.cargaId);
    if (carga === null) {
      return rechazado("no_encontrado");
    }
    const configuracion = await configuracionDelComercio(db);
    const hojas = hojasDeLaCarga(configuracion, carga.hojas);
    if (hojas === null) {
      return rechazado("hoja_sin_categoria");
    }
    const filas = (await filasQueEntran(db, carga.id)).map((fila) => {
      const hoja = hojas[fila.hoja];
      if (hoja === undefined) {
        throw new Error(`La hoja «${fila.hoja}» no tiene una categoría asignada`);
      }
      return { rastreo: hoja.reglas.rastreo, estado: fila.estado, valores: fila.valores };
    });
    const resumen = resumirPorSucursalYProducto(filas, { sucursales: sucursalesParaCarga(configuracion), aceptadas: new Map(Object.entries(carga.sucursalesAceptadas)) });
    const sucursales = resumen.sucursales.map((sucursal) => conCostoFormateado({ ...sucursal, productos: sucursal.productos.map(conCostoFormateado) }));
    return { ok: true, datos: conCostoFormateado({ ...resumen, sucursales }) };
  },
});

/** Carga · Confirmar una carga revisada: volver a revisarla y guardar las filas que entran, una sola vez */
export const confirmarCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ cargaId: z.uuid() }),
  async ejecutar({ usuario, entrada, db }) {
    const carga = await obtenerCarga(db, entrada.cargaId);
    if (carga === null) {
      return rechazado("no_encontrado");
    }
    const configuracion = await configuracionDelComercio(db);
    const hojas = hojasDeLaCarga(configuracion, carga.hojas);
    if (hojas === null) {
      return rechazado("hoja_sin_categoria");
    }
    const resultado = await aplicarCarga(db, {
      cargaId: carga.id,
      usuarioId: usuario.id,
      hojas,
      sucursales: sucursalesParaCarga(configuracion),
      sucursalesAceptadas: new Map(Object.entries(carga.sucursalesAceptadas)),
    });
    return resultado.ok ? { ok: true, datos: resultado.resumen } : rechazado(resultado.motivo);
  },
});

/** Carga · Aceptar las sucursales sugeridas que el dueño confirma y volver a revisar el borrador guardado, sin volver a subir el archivo */
export const aceptarSucursalesDeCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({
    cargaId: z.uuid(),
    aceptaciones: z.array(z.object({ texto: z.string().min(1).max(200), sucursal: z.string().min(1) })).min(1).max(200),
  }),
  async ejecutar({ usuario, entrada, db }) {
    const carga = await obtenerCarga(db, entrada.cargaId);
    if (carga === null) {
      return rechazado("no_encontrado");
    }
    const configuracion = await configuracionDelComercio(db);
    if (entrada.aceptaciones.some((aceptacion) => !configuracion.sucursales.some((candidata) => candidata.codigo === aceptacion.sucursal))) {
      return rechazado("sucursal_desconocida");
    }
    const hojas = hojasDeLaCarga(configuracion, carga.hojas);
    if (hojas === null) {
      return rechazado("hoja_sin_categoria");
    }
    const resultado = await aceptarSucursalesEnCarga(db, {
      cargaId: carga.id,
      usuarioId: usuario.id,
      hojas,
      sucursales: sucursalesParaCarga(configuracion),
      nuevas: new Map(entrada.aceptaciones.map((aceptacion) => [claveDeComparacion(aceptacion.texto), aceptacion.sucursal])),
    });
    return resultado.ok ? { ok: true, datos: { resumen: resultado.resumen, sucursalesPorConfirmar: resultado.sucursalesPorConfirmar } } : rechazado(resultado.motivo);
  },
});

function enBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

/** Carga · Descargar el Excel con las filas que no entraron y su problema, para corregirlas y volver a subirlas */
export const descargarErroresDeCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ cargaId: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const carga = await obtenerCarga(db, entrada.cargaId);
    if (carga === null) {
      return rechazado("no_encontrado");
    }
    const configuracion = await configuracionDelComercio(db);
    const bytes = await libroDeErrores(configuracion, carga.hojas, await filasQueNoEntran(db, carga.id));
    return { ok: true, datos: { nombreDeArchivo: `${carga.nombreArchivo.replace(/\.xlsx$/i, "")}-errores.xlsx`, contenidoBase64: enBase64(bytes) } };
  },
});

/** Carga · Descargar la plantilla de Excel armada con la configuración del comercio */
export const descargarPlantillaDeCarga = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ db }) {
    const bytes = await plantillaDeCarga(await configuracionDelComercio(db));
    return { ok: true, datos: { nombreDeArchivo: "plantilla-de-carga.xlsx", contenidoBase64: enBase64(bytes) } };
  },
});
