import "server-only";
import { z } from "zod";
import { baseDeDatos } from "@/datos/cliente";
import { leerFotoDeProducto } from "@/datos/inventario/productos";

export interface FotoServida {
  readonly tipo: string;
  readonly contenido: Buffer;
  readonly version: string;
}

/** Productos · Entregar los bytes de una foto de producto por su id, sin sesión porque la tienda las muestra */
export async function atenderFotoDeProducto(id: string): Promise<FotoServida | null> {
  if (!z.uuid().safeParse(id).success) {
    return null;
  }
  const foto = await leerFotoDeProducto(baseDeDatos(), id);
  return foto === null ? null : { tipo: foto.tipo, contenido: foto.contenido, version: String(foto.actualizadoEn.getTime()) };
}
