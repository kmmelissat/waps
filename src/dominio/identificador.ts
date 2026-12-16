import { esImeiValido } from "./imei";

/** Inventario · Comprobar que el identificador de un equipo cumple la validación de su categoría */
export function identificadorCumpleValidacion(validacion: string | null, identificador: string): boolean {
  if (validacion === "imei") {
    return esImeiValido(identificador);
  }
  return identificador.trim().length > 0;
}
