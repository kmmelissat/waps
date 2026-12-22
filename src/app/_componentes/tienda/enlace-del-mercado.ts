import type { FiltrosDelMercado } from "@/dominio/mercado";

const rutaDelMercado = "/tienda/productos";

type Cambios = Partial<{ [clave in keyof FiltrosDelMercado]: FiltrosDelMercado[clave] }>;

export function enlaceDelMercado(filtros: FiltrosDelMercado, cambios: Cambios): string {
  const f = { ...filtros, ...cambios };
  const parametros = new URLSearchParams();
  if (f.texto !== "") parametros.set("q", f.texto);
  for (const categoria of f.categorias) parametros.append("cat", categoria);
  for (const marca of f.marcas) parametros.append("marca", marca);
  for (const capacidad of f.capacidades) parametros.append("cap", capacidad);
  if (f.condicion !== null) parametros.set("cond", f.condicion);
  if (f.credito) parametros.set("credito", "1");
  if (f.oferta) parametros.set("oferta", "1");
  if (f.soloHoy) parametros.set("hoy", "1");
  if (f.precioMinCentavos !== null) parametros.set("min", String(Math.round(f.precioMinCentavos / 100)));
  if (f.precioMaxCentavos !== null) parametros.set("max", String(Math.round(f.precioMaxCentavos / 100)));
  if (f.orden !== "nombre") parametros.set("orden", f.orden);
  const texto = parametros.toString();
  return texto === "" ? rutaDelMercado : `${rutaDelMercado}?${texto}`;
}

export function sinFiltros(filtros: FiltrosDelMercado): FiltrosDelMercado {
  return { ...filtros, texto: "", categorias: [], marcas: [], capacidades: [], condicion: null, credito: false, oferta: false, soloHoy: false, precioMinCentavos: null, precioMaxCentavos: null };
}

export function cantidadDeFiltros(filtros: FiltrosDelMercado): number {
  return (
    filtros.categorias.length +
    filtros.marcas.length +
    filtros.capacidades.length +
    [filtros.condicion !== null, filtros.credito, filtros.oferta, filtros.soloHoy, filtros.precioMinCentavos !== null || filtros.precioMaxCentavos !== null].filter(Boolean).length
  );
}

export function alternar(lista: readonly string[], valor: string): string[] {
  return lista.includes(valor) ? lista.filter((actual) => actual !== valor) : [...lista, valor];
}
