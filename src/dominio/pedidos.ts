import { centavos, multiplicar, restar, sumar } from "./dinero";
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
export function totalDelPedido(lineas: readonly LineaParaTotal[], descuento: Centavos = centavos(0)): Centavos {
  return restar(
    lineas.reduce((total, linea) => sumar(total, totalDeLinea(linea)), centavos(0)),
    descuento,
  );
}

export type RechazoDeDescuento = "descuento_invalido" | "descuento_mayor_al_total" | "descuento_sin_motivo";

/** Pedidos · Revisar que un descuento sea entero, no pase del subtotal y traiga motivo */
export function validarDescuento(datos: {
  readonly subtotal: number;
  readonly descuento: number;
  readonly motivo: string | null;
}): { readonly ok: true } | { readonly ok: false; readonly motivo: RechazoDeDescuento } {
  if (!Number.isSafeInteger(datos.descuento) || datos.descuento < 0) {
    return { ok: false, motivo: "descuento_invalido" };
  }
  if (datos.descuento > datos.subtotal) {
    return { ok: false, motivo: "descuento_mayor_al_total" };
  }
  if (datos.descuento > 0 && (datos.motivo === null || datos.motivo.trim() === "")) {
    return { ok: false, motivo: "descuento_sin_motivo" };
  }
  return { ok: true };
}

/** Pedidos · Repartir el descuento del pedido entre sus líneas sin perder centavos */
export function repartirDescuento(subtotales: readonly number[], descuento: number): readonly number[] {
  const total = subtotales.reduce((suma, valor) => suma + valor, 0);
  if (descuento <= 0 || total <= 0) {
    return subtotales.map(() => 0);
  }
  const reparto = subtotales.map((valor) => Math.floor((valor * descuento) / total));
  let faltan = descuento - reparto.reduce((suma, valor) => suma + valor, 0);
  const porResto = subtotales
    .map((valor, indice) => ({ indice, resto: (valor * descuento) % total }))
    .sort((a, b) => b.resto - a.resto || a.indice - b.indice);
  for (const { indice } of porResto) {
    if (faltan === 0) break;
    reparto[indice] = (reparto[indice] ?? 0) + 1;
    faltan -= 1;
  }
  return reparto;
}

/** Pedidos · Crear el código legible con el que se reconoce un pedido */
export function codigoDePedido(azar: (limite: number) => number): string {
  const letras = Array.from({ length: largoDeCodigo }, () => alfabetoDeCodigos.charAt(azar(alfabetoDeCodigos.length)));
  return `P-${letras.join("")}`;
}
