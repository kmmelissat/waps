export type Disponibilidad = "hoy_aqui" | "hoy" | "otra_sucursal" | "agotado";

/** Tienda · Decir si un producto está disponible hoy, en la sucursal elegida o en otra */
export function disponibilidadDeProducto(datos: { readonly total: number; readonly enSucursal: number | null }): Disponibilidad {
  if (datos.total <= 0) {
    return "agotado";
  }
  if (datos.enSucursal === null) {
    return "hoy";
  }
  return datos.enSucursal > 0 ? "hoy_aqui" : "otra_sucursal";
}

/** Tienda · Elegir los productos destacados del inicio, de categorías distintas primero */
export function elegirDestacados<T extends { readonly categoria: string; readonly disponible: boolean }>(productos: readonly T[], maximo: number): T[] {
  const porCategoria = new Map<string, T[]>();
  for (const producto of productos) {
    if (!producto.disponible) continue;
    const lista = porCategoria.get(producto.categoria) ?? [];
    lista.push(producto);
    porCategoria.set(producto.categoria, lista);
  }
  const colas = [...porCategoria.values()];
  const elegidos: T[] = [];
  for (let ronda = 0; elegidos.length < maximo; ronda += 1) {
    const deLaRonda = colas.flatMap((cola) => (cola[ronda] === undefined ? [] : [cola[ronda] as T]));
    if (deLaRonda.length === 0) break;
    elegidos.push(...deLaRonda.slice(0, maximo - elegidos.length));
  }
  return elegidos;
}
