import type { Atributos, DefinicionDeCampo } from "./atributos";

/** Productos · Convertir un precio escrito en dólares a centavos, o null si no es un monto válido */
export function centavosDeTexto(texto: string): number | null {
  const limpio = texto.replace(/[\s$,]/g, "");
  const partes = /^(\d+)(?:\.(\d{1,2}))?$/.exec(limpio);
  if (partes === null) {
    return null;
  }
  const centavos = Number(partes[1]) * 100 + Number((partes[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** Productos · Reconocer si unos bytes son JPEG, PNG o WebP; null si es otra cosa */
export function tipoDeImagen(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  const empieza = (firma: readonly number[], desde = 0) => firma.every((valor, indice) => bytes[desde + indice] === valor);
  if (empieza([0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (empieza([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (empieza([0x52, 0x49, 0x46, 0x46]) && empieza([0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  return null;
}

/** Productos · Calcular la ganancia por unidad y su porcentaje sobre el precio; null si no hay costo registrado */
export function margenDe(precioCentavos: number, costoCentavos: number): { readonly centavos: number; readonly porcentaje: number | null } | null {
  if (costoCentavos <= 0) {
    return null;
  }
  const centavos = precioCentavos - costoCentavos;
  return { centavos, porcentaje: precioCentavos <= 0 ? null : Math.round((centavos / precioCentavos) * 1000) / 10 };
}

/** Productos · Mostrar centavos como el texto que se edita en el formulario */
export function textoDeCentavos(centavos: number): string {
  return `${Math.trunc(centavos / 100)}.${String(centavos % 100).padStart(2, "0")}`;
}

/** Productos · Pasar los valores escritos del formulario a los campos propios de la categoría */
export function atributosDeFormulario(definiciones: readonly DefinicionDeCampo[], valores: Readonly<Record<string, string>>): Atributos {
  const atributos: Record<string, unknown> = {};
  for (const definicion of definiciones) {
    const texto = (valores[definicion.clave] ?? "").trim();
    if (texto === "") {
      continue;
    }
    const numero = Number(texto);
    atributos[definicion.clave] = definicion.tipo === "numero" && Number.isFinite(numero) ? numero : texto;
  }
  return atributos;
}
