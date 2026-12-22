import { claveDeComparacion, limpiarTexto } from "./carga-texto";

const columnasQueSeBuscan = ["imei", "sku", "producto"];

function compacto(texto: string): string {
  return claveDeComparacion(texto).replace(/ /g, "");
}

/** Carga · Decir si una fila coincide con lo que se busca por IMEI, SKU o nombre, sin importar mayúsculas, tildes, espacios ni guiones */
export function coincideConBusqueda(valores: Readonly<Record<string, string>>, busqueda: string): boolean {
  if (limpiarTexto(busqueda) === "") {
    return true;
  }
  const buscado = compacto(busqueda);
  return buscado !== "" && columnasQueSeBuscan.some((columna) => compacto(valores[columna] ?? "").includes(buscado));
}
