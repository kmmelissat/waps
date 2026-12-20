import { claveDeComparacion, distanciaDeEdicion, limpiarTexto } from "./carga-texto";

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

export interface SucursalSugerida {
  readonly texto: string;
  readonly sucursal: string;
  readonly filas: number;
}

/** Carga · Listar cada sucursal sugerida distinta de una revisión con el código propuesto y cuántas filas la escriben así */
export function sucursalesSugeridasDe(
  filas: readonly { readonly valores: Readonly<Record<string, string>>; readonly problemas: readonly { readonly codigo: string }[] }[],
  sucursales: readonly SucursalConocida[],
): readonly SucursalSugerida[] {
  const porClave = new Map<string, { texto: string; sucursal: string; filas: number }>();
  for (const fila of filas) {
    if (!fila.problemas.some((problema) => problema.codigo === "sucursal_sugerida")) {
      continue;
    }
    const texto = limpiarTexto(fila.valores.sucursal ?? "");
    const lectura = buscarSucursal(texto, sucursales);
    if (lectura.tipo !== "sugerida") {
      continue;
    }
    const clave = claveDeComparacion(texto);
    const previa = porClave.get(clave);
    if (previa === undefined) {
      porClave.set(clave, { texto, sucursal: lectura.codigo, filas: 1 });
    } else {
      previa.filas += 1;
    }
  }
  return [...porClave.values()];
}
