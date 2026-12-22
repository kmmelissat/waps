export type SituacionDePaso = "hecho" | "actual" | "pendiente";

export interface PasoDelSeguimiento {
  readonly estado: string;
  readonly situacion: SituacionDePaso;
}

const largoDelCuerpoDelCodigo = 6;
const digitosMinimosParaCoincidir = 8;

/** Seguimiento · Marcar cada paso de un pedido como hecho, actual o pendiente según su estado */
export function pasosDelSeguimiento(estado: string, orden: readonly string[]): readonly PasoDelSeguimiento[] {
  const posicion = orden.indexOf(estado);
  const llegoAlFinal = posicion === orden.length - 1;
  return orden.map((paso, indice) => {
    if (posicion === -1 || indice > posicion) {
      return { estado: paso, situacion: "pendiente" };
    }
    if (indice < posicion || llegoAlFinal) {
      return { estado: paso, situacion: "hecho" };
    }
    return { estado: paso, situacion: "actual" };
  });
}

const milisegundosPorDia = 86_400_000;

/** Seguimiento · Saber si el enlace de una entrega terminada sigue vigente */
export function enlaceDeSeguimientoVigente(terminadaEn: Date, ahora: Date, dias: number): boolean {
  return ahora.getTime() - terminadaEn.getTime() < dias * milisegundosPorDia;
}

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

/** Seguimiento · Saber si dos teléfonos escritos distinto son el mismo número */
export function telefonosCoinciden(a: string, b: string): boolean {
  const primero = soloDigitos(a);
  const segundo = soloDigitos(b);
  if (primero.length < digitosMinimosParaCoincidir || segundo.length < digitosMinimosParaCoincidir) {
    return false;
  }
  return primero === segundo || primero.endsWith(segundo) || segundo.endsWith(primero);
}

/** Seguimiento · Dejar un código de pedido escrito a mano en su forma estándar */
export function normalizarCodigoDePedido(texto: string): string {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (limpio.length === largoDelCuerpoDelCodigo + 1 && limpio.startsWith("P")) {
    return `P-${limpio.slice(1)}`;
  }
  return `P-${limpio}`;
}
