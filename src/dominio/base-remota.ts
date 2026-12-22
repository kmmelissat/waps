import { esAnfitrionLocal } from "./proteccion-base";

const protocolosPermitidos = new Set(["postgres:", "postgresql:"]);
const modosSslPermitidos = new Set(["require", "verify-ca", "verify-full"]);

export function motivoDeRechazoDeBaseRemota(urlBase: string): string | null {
  let url: URL;
  try {
    url = new URL(urlBase);
  } catch {
    return "La URL de la base de datos no es válida";
  }
  if (!protocolosPermitidos.has(url.protocol)) {
    return "La URL debe empezar con postgres:// o postgresql://";
  }
  if (url.hostname === "" || esAnfitrionLocal(url.hostname) || url.hostname.startsWith("127.") || url.hostname === "0.0.0.0") {
    return "La base está en esta máquina: para bases locales usa npm run db:migrar y npm run semilla";
  }
  if (decodeURIComponent(url.pathname.replace(/^\//, "")) === "") {
    return "La URL no trae el nombre de la base";
  }
  const modo = url.searchParams.get("sslmode");
  if (modo === null || !modosSslPermitidos.has(modo)) {
    return "La URL debe traer ?sslmode=require (la conexión a una base en la nube va cifrada)";
  }
  return null;
}

export function anfitrionDeConfirmacion(urlBase: string): string {
  return new URL(urlBase).hostname;
}

export function confirmacionEsValida(escrito: string, urlBase: string): boolean {
  return escrito.trim() === anfitrionDeConfirmacion(urlBase);
}
