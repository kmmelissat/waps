export type LecturaDeCantidad = { readonly ok: true; readonly valor: number } | { readonly ok: false; readonly motivo: "vacia" | "no_entera" };

export type MotivoDeMontoInvalido = "vacio" | "negativo" | "formato" | "ambiguo" | "decimales";
export type LecturaDeMonto = { readonly ok: true; readonly centavos: number } | { readonly ok: false; readonly motivo: MotivoDeMontoInvalido };

const maximoDeDigitosEnteros = 12;
const soloNumeroYSeparadores = /^[\d.,]+$/;
const marcasCombinadas = /\p{M}/gu;

/** Carga · Dejar un texto leído del archivo sin espacios de más y con las tildes en una pieza */
export function limpiarTexto(texto: string): string {
  return texto.replace(/\s+/g, " ").trim().normalize("NFC");
}

/** Carga · Obtener la forma con la que se comparan dos textos, sin mayúsculas, tildes, guiones ni espacios dobles */
export function claveDeComparacion(texto: string): string {
  return limpiarTexto(texto)
    .normalize("NFD")
    .toLowerCase()
    .replace(marcasCombinadas, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Carga · Contar cuántos cambios de letra separan dos textos */
export function distanciaDeEdicion(a: string, b: string): number {
  let anterior = Array.from({ length: b.length + 1 }, (_, indice) => indice);
  for (let i = 1; i <= a.length; i += 1) {
    const actual = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const sustitucion = (anterior[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      actual[j] = Math.min(sustitucion, (anterior[j] ?? 0) + 1, (actual[j - 1] ?? 0) + 1);
    }
    anterior = actual;
  }
  return anterior[b.length] ?? 0;
}

/** Carga · Leer una cantidad entera de una celda: vale 5 y 5.0, no vale 5.5, un texto ni vacío */
export function leerCantidad(texto: string): LecturaDeCantidad {
  const limpio = limpiarTexto(texto);
  if (limpio === "") {
    return { ok: false, motivo: "vacia" };
  }
  const coincidencia = /^(-?\d{1,9})(?:[.,]0+)?$/.exec(limpio);
  return coincidencia?.[1] === undefined ? { ok: false, motivo: "no_entera" } : { ok: true, valor: Number(coincidencia[1]) };
}

function contar(texto: string, caracter: string): number {
  return texto.split(caracter).length - 1;
}

function centavosDe(entera: string, fraccion: string): LecturaDeMonto {
  if (entera.length > maximoDeDigitosEnteros) {
    return { ok: false, motivo: "formato" };
  }
  return { ok: true, centavos: Number(entera) * 100 + Number(fraccion.padEnd(2, "0")) };
}

function agrupadoEnMiles(partes: readonly string[]): boolean {
  return partes.every((parte, indice) => (indice === 0 ? /^\d{1,3}$/.test(parte) : /^\d{3}$/.test(parte)));
}

function leerConUnSoloSeparador(texto: string, separador: string): LecturaDeMonto {
  const partes = texto.split(separador);
  if (partes.length > 2) {
    return agrupadoEnMiles(partes) ? centavosDe(partes.join(""), "") : { ok: false, motivo: "formato" };
  }
  const [entera = "", fraccion = ""] = partes;
  if (!/^\d+$/.test(entera) || fraccion === "") {
    return { ok: false, motivo: "formato" };
  }
  if (fraccion.length <= 2) {
    return centavosDe(entera, fraccion);
  }
  if (fraccion.length === 3 && entera !== "0") {
    return { ok: false, motivo: "ambiguo" };
  }
  return { ok: false, motivo: "decimales" };
}

function leerConMilesYDecimales(texto: string): LecturaDeMonto {
  const decimal = texto.lastIndexOf(".") > texto.lastIndexOf(",") ? "." : ",";
  const miles = decimal === "." ? "," : ".";
  if (contar(texto, decimal) !== 1) {
    return { ok: false, motivo: "formato" };
  }
  const [entera = "", fraccion = ""] = texto.split(decimal);
  const grupos = entera.split(miles);
  if (grupos.length < 2 || !agrupadoEnMiles(grupos)) {
    return { ok: false, motivo: "formato" };
  }
  if (!/^\d+$/.test(fraccion)) {
    return { ok: false, motivo: "formato" };
  }
  return fraccion.length <= 2 ? centavosDe(grupos.join(""), fraccion) : { ok: false, motivo: "decimales" };
}

/** Carga · Leer un monto de una celda y pasarlo a centavos enteros sin números decimales de computadora */
export function leerMontoEnCentavos(texto: string): LecturaDeMonto {
  const sinMoneda = limpiarTexto(texto)
    .replace(/^(?:us\$|usd|\$)\s*/i, "")
    .replace(/\s+/g, "");
  if (sinMoneda === "") {
    return { ok: false, motivo: "vacio" };
  }
  const entreParentesis = /^\((.*)\)$/.exec(sinMoneda);
  const conSigno = sinMoneda.startsWith("-") ? sinMoneda.slice(1) : null;
  const sinSigno = entreParentesis?.[1] ?? conSigno;
  if (sinSigno !== null) {
    return soloNumeroYSeparadores.test(sinSigno) ? { ok: false, motivo: "negativo" } : { ok: false, motivo: "formato" };
  }
  if (!soloNumeroYSeparadores.test(sinMoneda)) {
    return { ok: false, motivo: "formato" };
  }
  const puntos = contar(sinMoneda, ".");
  const comas = contar(sinMoneda, ",");
  if (puntos > 0 && comas > 0) {
    return leerConMilesYDecimales(sinMoneda);
  }
  if (puntos + comas > 0) {
    return leerConUnSoloSeparador(sinMoneda, puntos > 0 ? "." : ",");
  }
  return centavosDe(sinMoneda, "");
}
