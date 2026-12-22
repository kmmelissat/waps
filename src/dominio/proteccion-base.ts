const anfitrionesLocales = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const sufijosPermitidos = ["_dev", "_test"];

export function esAnfitrionLocal(anfitrion: string): boolean {
  return anfitrionesLocales.has(anfitrion);
}

export function motivoDeRechazoDeBase(urlBase: string): string | null {
  let url: URL;
  try {
    url = new URL(urlBase);
  } catch {
    return "La URL de la base de datos no es válida";
  }
  if (!esAnfitrionLocal(url.hostname)) {
    return `La base está en "${url.hostname}" y solo se permite localhost`;
  }
  const nombre = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!sufijosPermitidos.some((sufijo) => nombre.endsWith(sufijo))) {
    return `La base "${nombre}" debe terminar en ${sufijosPermitidos.join(" o ")}`;
  }
  return null;
}
