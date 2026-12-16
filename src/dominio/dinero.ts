import type { Cantidad, Centavos } from "./tipos";

/** Dinero · Crear un monto en centavos de dólar */
export function centavos(valor: number): Centavos {
  if (!Number.isSafeInteger(valor)) {
    throw new RangeError(`Un monto debe ser un entero de centavos y se recibió ${valor}`);
  }
  return valor as Centavos;
}

/** Cantidad · Crear una cantidad entera no negativa */
export function cantidad(valor: number): Cantidad {
  if (!Number.isSafeInteger(valor) || valor < 0) {
    throw new RangeError(`Una cantidad debe ser un entero no negativo y se recibió ${valor}`);
  }
  return valor as Cantidad;
}

export function sumar(a: Centavos, b: Centavos): Centavos {
  return centavos(a + b);
}

export function restar(a: Centavos, b: Centavos): Centavos {
  return centavos(a - b);
}

export function multiplicar(monto: Centavos, por: Cantidad): Centavos {
  return centavos(monto * por);
}

/** Dinero · Mostrar un monto en dólares */
export function formatearUsd(monto: Centavos): string {
  const signo = monto < 0 ? "-" : "";
  const absoluto = Math.abs(monto);
  const dolares = Math.trunc(absoluto / 100).toLocaleString("en-US");
  const resto = String(absoluto % 100).padStart(2, "0");
  return `${signo}$${dolares}.${resto}`;
}
