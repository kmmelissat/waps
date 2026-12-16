import { centavos } from "./dinero";
import type { Cantidad, Centavos } from "./tipos";

export interface LoteConCosto {
  readonly cantidad: Cantidad;
  readonly costoUnitario: Centavos;
}

/** Inventario · Calcular el costo promedio al recibir mercadería */
export function costoPromedioPonderado(existente: LoteConCosto, entrante: LoteConCosto): Centavos {
  const total = existente.cantidad + entrante.cantidad;
  if (total === 0) {
    return entrante.costoUnitario;
  }
  const valor =
    existente.cantidad * existente.costoUnitario + entrante.cantidad * entrante.costoUnitario;
  return centavos(Math.round(valor / total));
}
