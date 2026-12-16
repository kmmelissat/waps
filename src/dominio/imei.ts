import type { Imei } from "./tipos";

function sumaLuhn(digitos: readonly number[]): number {
  let suma = 0;
  for (let posicion = 0; posicion < digitos.length; posicion += 1) {
    const desdeLaDerecha = digitos.length - 1 - posicion;
    const digito = digitos[posicion] ?? 0;
    if (desdeLaDerecha % 2 === 1) {
      const doble = digito * 2;
      suma += doble > 9 ? doble - 9 : doble;
    } else {
      suma += digito;
    }
  }
  return suma;
}

function aDigitos(texto: string): number[] {
  return Array.from(texto, Number);
}

/** Inventario · Comprobar que un IMEI sea válido */
export function esImeiValido(texto: string): texto is Imei {
  return /^\d{15}$/.test(texto) && sumaLuhn(aDigitos(texto)) % 10 === 0;
}

/** Inventario · Completar un IMEI de 14 dígitos con su dígito de control */
export function completarImei(base: string): Imei {
  if (!/^\d{14}$/.test(base)) {
    throw new RangeError("La base de un IMEI tiene 14 dígitos");
  }
  const control = (10 - (sumaLuhn([...aDigitos(base), 0]) % 10)) % 10;
  return `${base}${control}` as Imei;
}
