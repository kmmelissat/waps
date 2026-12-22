import type { SucursalConocida } from "@/dominio/carga-sucursales";
import { claveDeComparacion } from "@/dominio/carga-texto";
import type { DefinicionDeColumna } from "@/dominio/carga-columnas";
import type { ReglasDeCarga } from "@/dominio/carga-validacion";
import type { ConfiguracionComercio } from "./esquema-comercio";

export const limitesDeLectura = {
  maximoDeBytesDescomprimidos: 50 * 1024 * 1024,
  maximoDeEntradas: 200,
  maximoDeFilasPorHoja: 20000,
  maximoDeColumnasPorHoja: 100,
} as const;

type CategoriaConfigurada = ConfiguracionComercio["categorias"][number];

const nombresBase: Readonly<Record<string, readonly string[]>> = {
  sku: ["SKU"],
  producto: ["Producto", "Nombre"],
  condicion: ["Condición"],
  grado: ["Grado"],
  sucursal: ["Sucursal"],
  cantidad: ["Cantidad"],
  costo: ["Costo"],
  precio: ["Precio"],
};

function categoriaDe(configuracion: ConfiguracionComercio, codigo: string): CategoriaConfigurada {
  const categoria = configuracion.categorias.find((candidata) => candidata.codigo === codigo);
  if (categoria === undefined) {
    throw new Error(`La categoría «${codigo}» no existe en la configuración`);
  }
  return categoria;
}

/** Carga · Armar las reglas de revisión de una categoría a partir de la configuración del comercio */
export function reglasDeCarga(configuracion: ConfiguracionComercio, codigoDeCategoria: string): ReglasDeCarga {
  const categoria = categoriaDe(configuracion, codigoDeCategoria);
  const condiciones: Record<string, { condicion: "nuevo" | "usado"; grado: string | null }> = {
    nuevo: { condicion: "nuevo", grado: null },
    usado: { condicion: "usado", grado: null },
  };
  for (const grado of categoria.grados) {
    condiciones[claveDeComparacion(grado)] = { condicion: "usado", grado };
  }
  for (const [texto, lectura] of Object.entries(configuracion.carga.condiciones)) {
    const grado = lectura.grado === undefined ? null : (categoria.grados.find((candidato) => claveDeComparacion(candidato) === claveDeComparacion(lectura.grado ?? "")) ?? null);
    condiciones[claveDeComparacion(texto)] = { condicion: lectura.condicion, grado };
  }
  return {
    rastreo: categoria.rastreo,
    validacionDeIdentificador: categoria.identificador?.validacion ?? null,
    campos: categoria.campos.map((campo) => ({ clave: campo.clave, etiqueta: campo.etiqueta, obligatorio: campo.obligatorio, opciones: campo.opciones ?? null })),
    grados: categoria.grados,
    condiciones,
    umbralDeCantidadAlta: configuracion.carga.umbralDeCantidadAlta,
  };
}

/** Carga · Armar las columnas que se esperan en una hoja de una categoría, con sus nombres y sinónimos */
export function definicionesDeColumnas(configuracion: ConfiguracionComercio, codigoDeCategoria: string): readonly DefinicionDeColumna[] {
  const categoria = categoriaDe(configuracion, codigoDeCategoria);
  const porUnidad = categoria.rastreo === "por_unidad";
  const sinonimos = (clave: string): readonly string[] => configuracion.carga.columnas[clave] ?? [];
  const estandar = (clave: string, obligatoria: boolean, extra: readonly string[] = []): DefinicionDeColumna => ({
    clave,
    nombres: [...(nombresBase[clave] ?? []), ...extra, ...sinonimos(clave)],
    obligatoria,
  });
  return [
    estandar("sku", false),
    estandar("producto", true),
    ...(porUnidad ? [estandar("imei", true, [categoria.identificador?.etiqueta ?? "IMEI", "Identificador"])] : []),
    ...(porUnidad ? [estandar("condicion", true)] : []),
    ...(porUnidad && categoria.grados.length > 0 ? [estandar("grado", false)] : []),
    estandar("sucursal", true),
    ...(porUnidad ? [] : [estandar("cantidad", true)]),
    estandar("costo", true),
    estandar("precio", false),
    ...categoria.campos.map((campo) => ({ clave: campo.clave, nombres: [campo.etiqueta, ...sinonimos(campo.clave)], obligatoria: campo.obligatorio })),
  ];
}

/** Carga · Listar las sucursales del comercio con sus variantes de nombre aceptadas */
export function sucursalesParaCarga(configuracion: ConfiguracionComercio): readonly SucursalConocida[] {
  return configuracion.sucursales.map((sucursal) => ({ codigo: sucursal.codigo, nombre: sucursal.nombre, variantes: sucursal.variantes }));
}
