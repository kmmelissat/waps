import { claveDeComparacion, limpiarTexto } from "./carga-texto";

export interface SucursalConocida {
  readonly codigo: string;
  readonly nombre: string;
  readonly variantes: readonly string[];
}

export type LecturaDeSucursal =
  | { readonly tipo: "vacia" }
  | { readonly tipo: "exacta"; readonly codigo: string }
  | { readonly tipo: "variante"; readonly codigo: string }
  | { readonly tipo: "sugerida"; readonly codigo: string }
  | { readonly tipo: "ambigua"; readonly candidatas: readonly string[] }
  | { readonly tipo: "desconocida" };

const articulos = new Set(["la", "las", "el", "los"]);
const largoMinimoParaSugerir = 4;
const largoDeTextoCorto = 6;

function sinArticulo(clave: string): string {
  const [primera, ...resto] = clave.split(" ");
  return primera !== undefined && articulos.has(primera) && resto.length > 0 ? resto.join(" ") : clave;
}

function claveDeSucursal(texto: string): string {
  return sinArticulo(claveDeComparacion(texto));
}

function distanciaDeEdicion(a: string, b: string): number {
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

function clavesDe(sucursal: SucursalConocida): string[] {
  return [claveDeSucursal(sucursal.nombre), ...sucursal.variantes.map(claveDeSucursal)];
}

function sugerencias(clave: string, sucursales: readonly SucursalConocida[]): readonly string[] {
  if (clave.length < largoMinimoParaSugerir) {
    return [];
  }
  const umbral = clave.length <= largoDeTextoCorto ? 1 : 2;
  const cercanas = sucursales
    .map((sucursal) => ({ codigo: sucursal.codigo, distancia: Math.min(...clavesDe(sucursal).map((posible) => distanciaDeEdicion(clave, posible))) }))
    .filter((candidata) => candidata.distancia <= umbral);
  const mejor = Math.min(...cercanas.map((candidata) => candidata.distancia));
  return cercanas.filter((candidata) => candidata.distancia === mejor).map((candidata) => candidata.codigo);
}

/** Carga · Reconocer a qué sucursal se refiere el texto de una celda, sin adivinar cuando hay duda */
export function buscarSucursal(texto: string, sucursales: readonly SucursalConocida[]): LecturaDeSucursal {
  const limpio = limpiarTexto(texto);
  if (limpio === "") {
    return { tipo: "vacia" };
  }
  const identica = sucursales.find((sucursal) => limpiarTexto(sucursal.nombre) === limpio);
  if (identica !== undefined) {
    return { tipo: "exacta", codigo: identica.codigo };
  }
  const clave = claveDeSucursal(limpio);
  const conocida = sucursales.find((sucursal) => clavesDe(sucursal).includes(clave));
  if (conocida !== undefined) {
    return { tipo: "variante", codigo: conocida.codigo };
  }
  const palabras = clave.split(" ");
  const quePuedenSer = sucursales.filter((sucursal) => {
    const delNombre = claveDeSucursal(sucursal.nombre).split(" ");
    return palabras.every((palabra) => delNombre.includes(palabra));
  });
  if (quePuedenSer.length === 1 && quePuedenSer[0] !== undefined) {
    return { tipo: "variante", codigo: quePuedenSer[0].codigo };
  }
  if (quePuedenSer.length > 1) {
    return { tipo: "ambigua", candidatas: quePuedenSer.map((sucursal) => sucursal.codigo) };
  }
  const parecidas = sugerencias(clave, sucursales);
  if (parecidas.length === 1 && parecidas[0] !== undefined) {
    return { tipo: "sugerida", codigo: parecidas[0] };
  }
  return parecidas.length > 1 ? { tipo: "ambigua", candidatas: parecidas } : { tipo: "desconocida" };
}
