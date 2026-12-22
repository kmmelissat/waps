import { readdir } from "node:fs/promises";
import path from "node:path";
import { fotosPorSku } from "@/dominio/escaparate";

const carpetaDeFotos = path.join(process.cwd(), "public", "productos");

/** Tienda · Leer qué fotos de producto hay en public/productos, por SKU */
export async function fotosDeProductos(): Promise<ReadonlyMap<string, string>> {
  try {
    return fotosPorSku(await readdir(carpetaDeFotos));
  } catch {
    return new Map();
  }
}
