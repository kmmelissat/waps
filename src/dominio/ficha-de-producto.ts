export interface ColorDeProducto {
  readonly nombre: string;
  readonly hex: string;
}

export interface Especificacion {
  readonly etiqueta: string;
  readonly valor: string;
}

export interface OpcionDeCuotas {
  readonly cantidad: number;
  readonly montoCentavos: number;
}

export const maximoDeColores = 12;
export const maximoDeEspecificaciones = 12;
const cuotasHabituales = [3, 6, 12, 24, 36, 48, 60] as const;
const patronDeHex = /^#[0-9a-f]{6}$/i;

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

/** Producto · Leer los colores guardados, quedándose con los que tienen nombre y hex válidos y sin repetir nombre */
export function leerColores(valor: unknown): readonly ColorDeProducto[] {
  if (!Array.isArray(valor)) return [];
  const vistos = new Set<string>();
  const colores: ColorDeProducto[] = [];
  for (const fila of valor as readonly unknown[]) {
    const dato = fila !== null && typeof fila === "object" ? (fila as Record<string, unknown>) : {};
    const nombre = texto(dato.nombre);
    const hex = texto(dato.hex);
    if (nombre === "" || !patronDeHex.test(hex) || vistos.has(nombre.toLowerCase())) continue;
    vistos.add(nombre.toLowerCase());
    colores.push({ nombre, hex });
  }
  return colores.slice(0, maximoDeColores);
}

/** Producto · Leer las especificaciones de la vista rápida, sin filas incompletas */
export function leerEspecificaciones(valor: unknown): readonly Especificacion[] {
  if (!Array.isArray(valor)) return [];
  const filas: Especificacion[] = [];
  for (const fila of valor as readonly unknown[]) {
    const dato = fila !== null && typeof fila === "object" ? (fila as Record<string, unknown>) : {};
    const etiqueta = texto(dato.etiqueta);
    const valorDeLaFila = texto(dato.valor);
    if (etiqueta !== "" && valorDeLaFila !== "") filas.push({ etiqueta, valor: valorDeLaFila });
  }
  return filas.slice(0, maximoDeEspecificaciones);
}

/** Tienda · Opciones de pago en cuotas sin interés (3, 6, 12… hasta el máximo del comercio); vacío si el precio no alcanza el mínimo */
export function opcionesDeCuotas(precioCentavos: number, maximo: number | null, desdeCentavos: number | null): readonly OpcionDeCuotas[] {
  if (maximo === null || desdeCentavos === null || precioCentavos < desdeCentavos) return [];
  const cantidades = [...new Set([...cuotasHabituales.filter((cantidad) => cantidad <= maximo), maximo])].sort((a, b) => a - b);
  return cantidades.map((cantidad) => ({ cantidad, montoCentavos: Math.ceil(precioCentavos / cantidad) }));
}

/** Tienda · Fotos que se ven al elegir un color: las de ese color y luego las generales; todas si ese color no tiene fotos propias */
export function fotosDelColor<T extends { readonly color: string | null }>(fotos: readonly T[], color: string | null): readonly T[] {
  if (color === null) return fotos;
  const buscado = color.toLowerCase();
  const propias = fotos.filter((foto) => foto.color?.toLowerCase() === buscado);
  if (propias.length === 0) return fotos;
  return [...propias, ...fotos.filter((foto) => foto.color === null)];
}

/** Tienda · Productos de la misma categoría con precio más cercano, sin el mismo producto ni sus versiones */
export function productosParecidos<T extends { readonly id: string; readonly categoria: string; readonly precioCentavos: number; readonly grupo: string }>(
  actual: T,
  productos: readonly T[],
  maximo: number,
): readonly T[] {
  return productos
    .filter((otro) => otro.categoria === actual.categoria && otro.id !== actual.id && otro.grupo !== actual.grupo)
    .sort((a, b) => Math.abs(a.precioCentavos - actual.precioCentavos) - Math.abs(b.precioCentavos - actual.precioCentavos) || a.id.localeCompare(b.id))
    .slice(0, maximo);
}
