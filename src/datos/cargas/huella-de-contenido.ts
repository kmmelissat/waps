import { createHash } from "node:crypto";
import { contenidoCanonico, type FilaValidada } from "@/dominio/carga-validacion";

/** Cargas · Calcular la huella del contenido de una revisión, para reconocer el mismo inventario en otro archivo */
export function huellaDelContenido(validadas: readonly FilaValidada[]): string {
  const datos = validadas.flatMap((fila) => (fila.datos === null ? [] : [fila.datos]));
  return createHash("sha256").update(contenidoCanonico(datos)).digest("hex");
}
