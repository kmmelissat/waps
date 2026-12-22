import { capacidadDelNombre } from "./mercado";

export interface ProductoConVersiones {
  readonly id: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly precioCentavos: number;
  readonly total: number;
  readonly atributos: Readonly<Record<string, unknown>>;
}

export interface VersionDelModelo {
  readonly id: string;
  readonly capacidad: string | null;
  readonly color: string | null;
  readonly precioCentavos: number;
  readonly disponible: boolean;
  readonly actual: boolean;
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : null;
}

function gigas(capacidad: string | null): number {
  const partes = /^(\d+) (GB|TB)$/.exec(capacidad ?? "");
  if (partes?.[1] === undefined) return 0;
  return Number(partes[1]) * (partes[2] === "TB" ? 1024 : 1);
}

/** Tienda · Nombre del modelo sin su capacidad, para agrupar las versiones de un mismo producto */
export function modeloDelNombre(nombre: string): string {
  return nombre.replace(/\s*\b\d{1,4}\s?(GB|TB)\b/i, "").replace(/\s{2,}/g, " ").trim();
}

/** Tienda · Capacidad y color de un producto, como «256 GB · Rosa», solo con lo que de verdad tiene */
export function detalleDelProducto(nombre: string, atributos: Readonly<Record<string, unknown>>): string | null {
  const partes = [texto(atributos.almacenamiento) ?? capacidadDelNombre(nombre), texto(atributos.color)].filter((parte): parte is string => parte !== null);
  return partes.length === 0 ? null : partes.join(" · ");
}

/** Tienda · Versiones del mismo modelo y categoría (capacidad y color), de menor a mayor capacidad; vacío si solo hay una */
export function versionesDelModelo(idActual: string, productos: readonly ProductoConVersiones[]): readonly VersionDelModelo[] {
  const actual = productos.find((producto) => producto.id === idActual);
  if (actual === undefined) return [];
  const modelo = modeloDelNombre(actual.nombre).toLowerCase();
  const hermanas = productos.filter((producto) => producto.categoria === actual.categoria && modeloDelNombre(producto.nombre).toLowerCase() === modelo);
  if (hermanas.length < 2) return [];
  return hermanas
    .map((producto) => ({
      id: producto.id,
      capacidad: texto(producto.atributos.almacenamiento) ?? capacidadDelNombre(producto.nombre),
      color: texto(producto.atributos.color),
      precioCentavos: producto.precioCentavos,
      disponible: producto.total > 0,
      actual: producto.id === idActual,
    }))
    .sort((a, b) => gigas(a.capacidad) - gigas(b.capacidad) || a.precioCentavos - b.precioCentavos);
}
