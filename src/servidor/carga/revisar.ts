import { definicionesDeColumnas, reglasDeCarga, sucursalesParaCarga } from "@/config/carga";
import type { ConfiguracionComercio } from "@/config/esquema-comercio";
import { contextoDeCarga } from "@/datos/cargas/contexto";
import { huellaDelContenido } from "@/datos/cargas/huella-de-contenido";
import type { FilaParaGuardar } from "@/datos/cargas/borrador";
import type { Ejecutor } from "@/datos/cliente";
import { leerHoja, type LecturaDeHoja } from "@/dominio/carga-hojas";
import { sucursalesSugeridasDe, type SucursalSugerida } from "@/dominio/carga-sucursales";
import { resumirCarga, validarFilas, type FilaLeida, type FilaValidada, type ResumenDeCarga } from "@/dominio/carga-validacion";
import type { HojaLeida } from "./leer-libro";

export interface EleccionDeHoja {
  readonly hoja: string;
  readonly categoria: string | null;
  readonly columnas?: readonly (string | null)[] | undefined;
}

export type MotivoDeRevisionImposible = "hoja_sin_categoria" | "sin_encabezados" | "faltan_columnas" | "demasiadas_filas" | "sin_filas";

export type ResultadoDeRevision =
  | {
      readonly ok: true;
      readonly filas: readonly FilaParaGuardar[];
      readonly resumen: ResumenDeCarga;
      readonly huellaContenido: string;
      readonly hojas: Readonly<Record<string, string>>;
      readonly sucursalesPorConfirmar: readonly SucursalSugerida[];
    }
  | { readonly ok: false; readonly motivo: MotivoDeRevisionImposible; readonly hoja?: string };

interface HojaPorRevisar {
  readonly nombre: string;
  readonly categoria: string;
  readonly filas: readonly FilaLeida[];
}

function existeLaCategoria(configuracion: ConfiguracionComercio, categoria: string): boolean {
  return configuracion.categorias.some((candidata) => candidata.codigo === categoria);
}

/** Carga · Leer una hoja según la categoría y las columnas elegidas, con las reglas de la configuración */
export function leerHojaConfigurada(configuracion: ConfiguracionComercio, hoja: HojaLeida, eleccion: EleccionDeHoja): { readonly categoria: string | null; readonly lectura: LecturaDeHoja | null } {
  const categoria = eleccion.categoria;
  if (categoria === null || !existeLaCategoria(configuracion, categoria)) {
    return { categoria: null, lectura: null };
  }
  return { categoria, lectura: leerHoja(hoja.nombre, hoja.celdas, definicionesDeColumnas(configuracion, categoria), eleccion.columnas ?? null) };
}

/** Carga · Revisar las hojas elegidas de un libro contra las reglas del comercio y el inventario, sin guardar nada */
export async function revisarLibro(ejecutor: Ejecutor, configuracion: ConfiguracionComercio, hojas: readonly HojaLeida[], elecciones: readonly EleccionDeHoja[]): Promise<ResultadoDeRevision> {
  const porRevisar: HojaPorRevisar[] = [];
  for (const hoja of hojas) {
    const eleccion = elecciones.find((candidata) => candidata.hoja === hoja.nombre);
    if (eleccion === undefined || (eleccion.categoria !== null && !existeLaCategoria(configuracion, eleccion.categoria))) {
      return { ok: false, motivo: "hoja_sin_categoria", hoja: hoja.nombre };
    }
    const { categoria, lectura } = leerHojaConfigurada(configuracion, hoja, eleccion);
    if (categoria === null) {
      continue;
    }
    if (lectura === null || !lectura.ok) {
      return { ok: false, motivo: "sin_encabezados", hoja: hoja.nombre };
    }
    if (lectura.faltan.length > 0) {
      return { ok: false, motivo: "faltan_columnas", hoja: hoja.nombre };
    }
    porRevisar.push({ nombre: hoja.nombre, categoria, filas: lectura.filas });
  }
  const totalDeFilas = porRevisar.reduce((suma, hoja) => suma + hoja.filas.length, 0);
  if (totalDeFilas === 0) {
    return { ok: false, motivo: "sin_filas" };
  }
  if (totalDeFilas > configuracion.carga.maximoDeFilas) {
    return { ok: false, motivo: "demasiadas_filas" };
  }

  const sucursales = sucursalesParaCarga(configuracion);
  const validadas: FilaValidada[] = [];
  const filasParaGuardar: FilaParaGuardar[] = [];
  for (const hoja of porRevisar) {
    const contexto = await contextoDeCarga(ejecutor, { reglas: reglasDeCarga(configuracion, hoja.categoria), sucursales, sucursalesAceptadas: new Map() }, hoja.filas);
    validarFilas(hoja.filas, contexto).forEach((validada, indice) => {
      const original = hoja.filas[indice];
      if (original === undefined) {
        throw new Error("La revisión devolvió una fila que no se leyó");
      }
      validadas.push(validada);
      filasParaGuardar.push({ hoja: validada.hoja, numero: validada.numero, valores: original.valores, estado: validada.estado, problemas: validada.problemas });
    });
  }
  return {
    ok: true,
    filas: filasParaGuardar,
    resumen: resumirCarga(validadas),
    huellaContenido: huellaDelContenido(validadas),
    hojas: Object.fromEntries(porRevisar.map((hoja) => [hoja.nombre, hoja.categoria])),
    sucursalesPorConfirmar: sucursalesSugeridasDe(filasParaGuardar, sucursales),
  };
}
