export const extensionesDeFoto = ["webp", "jpg", "jpeg", "png", "avif"] as const;

const patronDeFoto = new RegExp(`^([A-Za-z0-9][A-Za-z0-9._-]*)\\.(${extensionesDeFoto.join("|")})$`, "i");

/** Tienda · Asociar cada archivo de foto con el SKU que lleva por nombre */
export function fotosPorSku(archivos: readonly string[]): ReadonlyMap<string, string> {
  const orden = (archivo: string) => extensionesDeFoto.indexOf(archivo.split(".").pop()?.toLowerCase() as (typeof extensionesDeFoto)[number]);
  const elegidas = new Map<string, string>();
  for (const archivo of [...archivos].sort((a, b) => orden(b) - orden(a))) {
    const partes = patronDeFoto.exec(archivo);
    if (partes?.[1] !== undefined) {
      elegidas.set(partes[1].toLowerCase(), `/productos/${encodeURIComponent(archivo)}`);
    }
  }
  return elegidas;
}

/** Tienda · Buscar la foto de un SKU sin distinguir mayúsculas */
export function fotoDeSku(fotos: ReadonlyMap<string, string>, sku: string): string | null {
  return fotos.get(sku.toLowerCase()) ?? null;
}

/** Tienda · Todas las fotos de un SKU: la principal y las numeradas (SKU.2, SKU.3…), en orden */
export function galeriaDeSku(fotos: ReadonlyMap<string, string>, sku: string): readonly string[] {
  const principal = fotoDeSku(fotos, sku);
  if (principal === null) return [];
  const prefijo = `${sku.toLowerCase()}.`;
  const numeradas = [...fotos]
    .flatMap(([clave, ruta]) => (clave.startsWith(prefijo) && /^\d+$/.test(clave.slice(prefijo.length)) ? [{ numero: Number(clave.slice(prefijo.length)), ruta }] : []))
    .sort((a, b) => a.numero - b.numero)
    .map((foto) => foto.ruta);
  return [principal, ...numeradas];
}

/** Tienda · Dejar solo las promociones que siguen vigentes en la fecha dada (AAAA-MM-DD) */
export function promocionesVigentes<T extends { readonly vigenciaHasta?: string | undefined }>(promociones: readonly T[], hoy: string): readonly T[] {
  return promociones.filter((promocion) => promocion.vigenciaHasta === undefined || hoy <= promocion.vigenciaHasta);
}
