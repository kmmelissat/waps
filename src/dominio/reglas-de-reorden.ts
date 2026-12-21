export interface ReglaDeReorden {
  readonly diasDeEntregaProveedor: number;
  readonly reserva: number;
}

export type OrigenDeLaRegla = "producto" | "categoria" | "proveedor" | "defecto";

export interface ReglaResuelta extends ReglaDeReorden {
  readonly origen: OrigenDeLaRegla;
}

/** Quiebres · Elegir los días del proveedor y la reserva: producto, categoría, proveedor o valores por defecto */
export function resolverReglaDeReorden(entrada: {
  readonly delProducto: ReglaDeReorden | null;
  readonly deLaCategoria: ReglaDeReorden | null;
  readonly diasDelProveedor: number | null;
  readonly porDefecto: ReglaDeReorden;
}): ReglaResuelta {
  if (entrada.delProducto !== null) {
    return { ...entrada.delProducto, origen: "producto" };
  }
  if (entrada.deLaCategoria !== null) {
    return { ...entrada.deLaCategoria, origen: "categoria" };
  }
  if (entrada.diasDelProveedor !== null) {
    return { diasDeEntregaProveedor: entrada.diasDelProveedor, reserva: entrada.porDefecto.reserva, origen: "proveedor" };
  }
  return { ...entrada.porDefecto, origen: "defecto" };
}
