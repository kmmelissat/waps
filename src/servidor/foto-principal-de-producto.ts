import type { Ejecutor } from "@/datos/cliente";
import { primerasFotosPorSku } from "@/datos/inventario/productos";
import { fotoDeSku } from "@/dominio/escaparate";
import { fotosDeProductos } from "./fotos-de-productos";

/** Productos · Elegir la foto principal de cada SKU: la subida a la base si existe y si no la de public/productos */
export async function fotoPrincipalPorSku(db: Ejecutor): Promise<(sku: string) => string | null> {
  const [subidas, archivos] = await Promise.all([primerasFotosPorSku(db), fotosDeProductos()]);
  return (sku) => {
    const subida = subidas.get(sku.toLowerCase());
    return subida === undefined ? fotoDeSku(archivos, sku) : `/api/fotos/${subida}`;
  };
}
