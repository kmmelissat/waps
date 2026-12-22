const origenSinDefinir = "local";

/** Límites · Saber la IP del cliente solo con la cabecera que pone el proxy de confianza */
export function ipDelCliente(cabeceras: Headers, cabeceraDeConfianza: string | undefined): string {
  const nombre = cabeceraDeConfianza?.trim().toLowerCase();
  if (nombre === undefined || nombre === "") {
    return origenSinDefinir;
  }
  const valor = cabeceras.get(nombre);
  if (valor === null) {
    return origenSinDefinir;
  }
  const partes = valor.split(",").map((parte) => parte.trim());
  const ip = nombre === "x-forwarded-for" ? partes[partes.length - 1] : partes[0];
  return ip !== undefined && ip !== "" ? ip : origenSinDefinir;
}
