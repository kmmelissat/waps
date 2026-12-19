import { eq, inArray } from "drizzle-orm";
import type { SucursalConocida } from "@/dominio/carga-sucursales";
import { limpiarTexto } from "@/dominio/carga-texto";
import { identificadorDeCelda, normalizarSku, skuPropuestoDe, type ContextoDeCarga, type FilaLeida, type ReglasDeCarga } from "@/dominio/carga-validacion";
import type { Ejecutor } from "../cliente";
import { existencia, producto, sucursal, unidad } from "../esquema";

export interface BaseDelContexto {
  readonly reglas: ReglasDeCarga;
  readonly sucursales: readonly SucursalConocida[];
  readonly sucursalesAceptadas: ReadonlyMap<string, string>;
}

const largoDeBloque = 1000;

function sinRepetir(textos: readonly string[]): string[] {
  return [...new Set(textos.filter((texto) => texto !== ""))];
}

function enBloques<T>(elementos: readonly T[]): T[][] {
  const bloques: T[][] = [];
  for (let desde = 0; desde < elementos.length; desde += largoDeBloque) {
    bloques.push(elementos.slice(desde, desde + largoDeBloque));
  }
  return bloques;
}

function skuDeLaFila(fila: FilaLeida): string {
  const sku = normalizarSku(fila.valores.sku ?? "");
  const nombre = limpiarTexto(fila.valores.producto ?? "");
  return sku !== "" ? sku : nombre === "" ? "" : skuPropuestoDe(nombre);
}

/** Cargas · Leer del inventario lo que hace falta para revisar las filas de un archivo: IMEI ya registrados, productos y existencias */
export async function contextoDeCarga(ejecutor: Ejecutor, base: BaseDelContexto, filas: readonly FilaLeida[]): Promise<ContextoDeCarga> {
  const skus = sinRepetir(filas.map(skuDeLaFila));
  const identificadores = sinRepetir(filas.map((fila) => identificadorDeCelda(fila.valores.imei ?? "", base.reglas.validacionDeIdentificador)));

  const identificadoresExistentes = new Set<string>();
  if (base.reglas.rastreo === "por_unidad") {
    for (const bloque of enBloques(identificadores)) {
      const encontrados = await ejecutor.select({ identificador: unidad.identificador }).from(unidad).where(inArray(unidad.identificador, bloque));
      for (const encontrado of encontrados) {
        identificadoresExistentes.add(encontrado.identificador);
      }
    }
  }

  const productosExistentes = new Map<string, { readonly nombre: string; readonly precioCentavos: number | null }>();
  const existencias = new Map<string, number>();
  for (const bloque of enBloques(skus)) {
    const productos = await ejecutor.select({ sku: producto.sku, nombre: producto.nombre, precio: producto.precioCentavos }).from(producto).where(inArray(producto.sku, bloque));
    for (const fila of productos) {
      productosExistentes.set(fila.sku, { nombre: fila.nombre, precioCentavos: fila.precio });
    }
    if (base.reglas.rastreo === "por_cantidad") {
      const conExistencia = await ejecutor
        .select({ sku: producto.sku, sucursal: sucursal.codigo, cantidad: existencia.cantidad })
        .from(existencia)
        .innerJoin(producto, eq(producto.id, existencia.productoId))
        .innerJoin(sucursal, eq(sucursal.id, existencia.sucursalId))
        .where(inArray(producto.sku, bloque));
      for (const fila of conExistencia) {
        existencias.set(`${fila.sku}|${fila.sucursal}`, fila.cantidad);
      }
    }
  }

  return {
    reglas: base.reglas,
    sucursales: base.sucursales,
    identificadoresExistentes,
    productosExistentes,
    existencias,
    sucursalesAceptadas: base.sucursalesAceptadas,
  };
}
