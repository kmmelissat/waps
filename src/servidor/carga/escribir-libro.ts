import writeExcelFile from "write-excel-file/node";
import { definicionesDeColumnas } from "@/config/carga";
import type { ConfiguracionComercio } from "@/config/esquema-comercio";
import type { FilaDeCargaGuardada } from "@/datos/cargas/consultas";

type Fila = ReturnType<typeof filaDeTexto>;

const largoMaximoDelNombreDeHoja = 31;

function nombreDeHoja(nombre: string): string {
  const limpio = nombre.replace(/[[\]:*?/\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, largoMaximoDelNombreDeHoja);
  return limpio === "" ? "Hoja" : limpio;
}

function filaDeTexto(textos: readonly string[], negrita = false) {
  return textos.map((texto) => (texto === "" ? null : { value: texto, type: String, ...(negrita ? { fontWeight: "bold" as const } : {}) }));
}

function encabezadosDe(configuracion: ConfiguracionComercio, categoria: string): readonly string[] {
  return definicionesDeColumnas(configuracion, categoria).map((definicion) => definicion.nombres[0] ?? definicion.clave);
}

function enColumnas(columnas: readonly (readonly string[])[]): Fila[] {
  const alto = columnas.reduce((mayor, columna) => (columna.length > mayor ? columna.length : mayor), 0);
  return Array.from({ length: alto }, (_, fila) => filaDeTexto(columnas.map((columna) => columna[fila] ?? "")));
}

async function aBytes(hojas: readonly { readonly sheet: string; readonly data: Fila[] }[]): Promise<Uint8Array> {
  return new Uint8Array(await writeExcelFile([...hojas]).toBuffer());
}

function listasDeLaPlantilla(configuracion: ConfiguracionComercio): Fila[] {
  const opciones = new Map<string, readonly string[]>();
  for (const categoria of configuracion.categorias) {
    for (const campo of categoria.campos) {
      if (campo.opciones !== undefined && !opciones.has(campo.etiqueta)) {
        opciones.set(campo.etiqueta, campo.opciones);
      }
    }
  }
  const grados = [...new Set(configuracion.categorias.flatMap((categoria) => categoria.grados))];
  const encabezados = ["Sucursales", "Condiciones", "Grados", ...opciones.keys()];
  const valores = [configuracion.sucursales.map((sucursal) => sucursal.nombre), ["nuevo", "usado"], grados, ...opciones.values()];
  return [filaDeTexto(encabezados, true), ...enColumnas(valores)];
}

function instruccionesDeLaPlantilla(configuracion: ConfiguracionComercio): Fila[] {
  const lineas = [
    "Cómo llenar la plantilla",
    "Llena una hoja por categoría. No cambies los nombres de las columnas.",
    "Una fila es un equipo (con su identificador) o un producto en una sucursal (con su cantidad).",
    "Escribe los montos con dos decimales, por ejemplo 410.00. Las hojas «Listas» e «Instrucciones» no se cargan.",
    "",
    ...configuracion.categorias.map((categoria) => `${categoria.nombre}: ${definicionesDeColumnas(configuracion, categoria.codigo).filter((definicion) => definicion.obligatoria).map((definicion) => definicion.nombres[0] ?? definicion.clave).join(", ")} son obligatorias.`),
  ];
  return lineas.map((linea, indice) => filaDeTexto([linea], indice === 0));
}

/** Carga · Armar la plantilla de Excel del comercio: una hoja por categoría, sus listas y sus instrucciones */
export async function plantillaDeCarga(configuracion: ConfiguracionComercio): Promise<Uint8Array> {
  return aBytes([
    ...configuracion.categorias.map((categoria) => ({ sheet: nombreDeHoja(categoria.nombre), data: [filaDeTexto(encabezadosDe(configuracion, categoria.codigo), true)] })),
    { sheet: "Listas", data: listasDeLaPlantilla(configuracion) },
    { sheet: "Instrucciones", data: instruccionesDeLaPlantilla(configuracion) },
  ]);
}

/** Carga · Armar el Excel con las filas que no entraron y el problema de cada una, en el orden de columnas de la plantilla */
export async function libroDeErrores(configuracion: ConfiguracionComercio, categoriasPorHoja: Readonly<Record<string, string>>, filas: readonly FilaDeCargaGuardada[]): Promise<Uint8Array> {
  const hojas = Object.entries(categoriasPorHoja).flatMap(([hoja, categoria]) => {
    if (!configuracion.categorias.some((candidata) => candidata.codigo === categoria)) {
      return [];
    }
    const claves = definicionesDeColumnas(configuracion, categoria).map((definicion) => definicion.clave);
    const delaHoja = filas.filter((fila) => fila.hoja === hoja);
    return [
      {
        sheet: nombreDeHoja(hoja),
        data: [
          filaDeTexto([...encabezadosDe(configuracion, categoria), "Problema"], true),
          ...delaHoja.map((fila) => filaDeTexto([...claves.map((clave) => fila.valores[clave] ?? ""), fila.problemas.filter((problema) => problema.nivel !== "info").map((problema) => problema.mensaje).join("; ")])),
        ],
      },
    ];
  });
  return aBytes(hojas);
}
