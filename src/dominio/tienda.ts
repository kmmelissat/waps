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

/** Tienda · Armar el enlace de WhatsApp con un mensaje, si el comercio tiene número */
export function enlaceDeWhatsapp(numero: string | undefined, mensaje: string): string | null {
  if (numero === undefined || numero === "") {
    return null;
  }
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

/** Tienda · Elegir qué datos del producto se muestran, con las etiquetas de su categoría */
export function filasDeDatos(
  campos: readonly { readonly clave: string; readonly etiqueta: string }[],
  atributos: Readonly<Record<string, unknown>>,
): { readonly etiqueta: string; readonly valor: string }[] {
  return campos.flatMap((campo) => {
    const valor = atributos[campo.clave];
    const texto = typeof valor === "number" ? String(valor) : typeof valor === "string" ? valor.trim() : "";
    return texto === "" ? [] : [{ etiqueta: campo.etiqueta, valor: texto }];
  });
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

/** Tienda · Ordenar sucursales o categorías como en la configuración del comercio, lo que no aparece va al final */
export function ordenarComoEnLaConfiguracion<T extends { readonly codigo: string }>(elementos: readonly T[], codigosEnOrden: readonly string[]): T[] {
  const lugar = (codigo: string) => {
    const posicion = codigosEnOrden.indexOf(codigo);
    return posicion === -1 ? codigosEnOrden.length : posicion;
  };
  return [...elementos].sort((a, b) => lugar(a.codigo) - lugar(b.codigo));
}
