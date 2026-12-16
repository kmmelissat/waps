import { centavos, multiplicar, sumar } from "./dinero";
import type { Cantidad, Centavos } from "./tipos";

export interface LineaParaTotal {
  readonly precioUnitario: Centavos;
  readonly cantidad: Cantidad;
}

const alfabetoDeCodigos = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const largoDeCodigo = 6;

/** Pedidos · Calcular lo que cuesta una línea del pedido */
export function totalDeLinea(linea: LineaParaTotal): Centavos {
  return multiplicar(linea.precioUnitario, linea.cantidad);
}

/** Pedidos · Calcular el total de un pedido */
export function totalDelPedido(lineas: readonly LineaParaTotal[]): Centavos {
  return lineas.reduce((total, linea) => sumar(total, totalDeLinea(linea)), centavos(0));
}

/** Pedidos · Crear el código legible con el que se reconoce un pedido */
export function codigoDePedido(azar: (limite: number) => number): string {
  const letras = Array.from({ length: largoDeCodigo }, () => alfabetoDeCodigos.charAt(azar(alfabetoDeCodigos.length)));
  return `P-${letras.join("")}`;
}
