const veces = 3;
const diferenciaMinimaMs = 5;

/** Tiempos · Decidir si una acción empeoró respecto a su línea base */
export function empeoroElTiempo(actualMs: number, baseMs: number): boolean {
  return actualMs > baseMs * veces && actualMs - baseMs > diferenciaMinimaMs;
}
