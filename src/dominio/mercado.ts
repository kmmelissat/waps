export type CondicionDelMercado = "nuevo" | "usado";
export type OrdenDelMercado = "nombre" | "precio-asc" | "precio-desc";
type Consulta = Readonly<Record<string, string | string[] | undefined>>;

export interface ProductoDelMercado {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly categoriaNombre: string;
  readonly precioCentavos: number;
  readonly total: number;
  readonly condiciones: readonly CondicionDelMercado[];
  readonly marca: string;
  readonly capacidad: string | null;
}

export interface ContextoDelMercado {
  readonly credito: { readonly desdeCentavos: number; readonly cuotas: number } | undefined;
  readonly ofertas: readonly { readonly sku: string; readonly precioCentavos: number }[];
}

export interface FiltrosDelMercado {
  readonly texto: string;
  readonly categorias: readonly string[];
  readonly marcas: readonly string[];
  readonly capacidades: readonly string[];
  readonly condicion: CondicionDelMercado | null;
  readonly credito: boolean;
  readonly oferta: boolean;
  readonly soloHoy: boolean;
  readonly precioMinCentavos: number | null;
  readonly precioMaxCentavos: number | null;
  readonly orden: OrdenDelMercado;
}

export type FacetaDelMercado = "categorias" | "marcas" | "capacidades" | "condicion" | "credito" | "oferta" | "soloHoy" | "precio";

const ordenes: readonly OrdenDelMercado[] = ["nombre", "precio-asc", "precio-desc"];
export const marcaSinNombre = "Otras marcas";

function varios(consulta: Consulta, clave: string, valido: (valor: string) => boolean): string[] {
  const crudo = consulta[clave];
  const lista = typeof crudo === "string" ? [crudo] : (crudo ?? []);
  return [...new Set(lista.filter((valor) => valor.length <= 40 && valido(valor)))].slice(0, 12);
}

function dolares(consulta: Consulta, clave: string): number | null {
  const crudo = consulta[clave];
  return typeof crudo === "string" && /^\d{1,6}$/.test(crudo) ? Number(crudo) * 100 : null;
}

/** Tienda · Leer los filtros del marketplace desde la URL, ignorando lo inválido */
export function leerFiltrosDelMercado(consulta: Consulta): FiltrosDelMercado {
  const uno = (clave: string) => (typeof consulta[clave] === "string" ? consulta[clave] : "");
  const orden = ordenes.find((candidato) => candidato === uno("orden"));
  return {
    texto: uno("q").trim().slice(0, 80),
    categorias: varios(consulta, "cat", (valor) => /^[a-z][a-z0-9_]*$/.test(valor)),
    marcas: varios(consulta, "marca", (valor) => valor.trim() !== ""),
    capacidades: varios(consulta, "cap", (valor) => /^\d{1,4} (GB|TB)$/.test(valor)),
    condicion: uno("cond") === "nuevo" ? "nuevo" : uno("cond") === "usado" ? "usado" : null,
    credito: uno("credito") === "1",
    oferta: uno("oferta") === "1",
    soloHoy: uno("hoy") === "1",
    precioMinCentavos: dolares(consulta, "min"),
    precioMaxCentavos: dolares(consulta, "max"),
    orden: orden ?? "nombre",
  };
}

/** Tienda · Marca de un producto: la de sus datos o la que reconozca por palabras del nombre */
export function marcaDelProducto(nombre: string, atributos: Readonly<Record<string, unknown>>, marcas: Readonly<Record<string, readonly string[]>>): string {
  if (typeof atributos.marca === "string" && atributos.marca.trim() !== "") return atributos.marca.trim();
  const minuscula = nombre.toLowerCase();
  const encontrada = Object.entries(marcas).find(([marca, palabras]) => minuscula.includes(marca.toLowerCase()) || palabras.some((palabra) => minuscula.includes(palabra.toLowerCase())));
  return encontrada?.[0] ?? marcaSinNombre;
}

/** Tienda · Capacidad de almacenamiento que menciona el nombre, como «128 GB» */
export function capacidadDelNombre(nombre: string): string | null {
  const partes = /\b(\d{1,4})\s?(GB|TB)\b/i.exec(nombre);
  return partes?.[1] === undefined || partes[2] === undefined ? null : `${partes[1]} ${partes[2].toUpperCase()}`;
}

/** Tienda · Precio de oferta de un producto, solo si es menor al normal */
export function precioDeOferta(producto: Pick<ProductoDelMercado, "sku" | "precioCentavos">, ofertas: ContextoDelMercado["ofertas"]): number | null {
  const oferta = ofertas.find((candidata) => candidata.sku.toLowerCase() === producto.sku.toLowerCase());
  return oferta !== undefined && oferta.precioCentavos < producto.precioCentavos ? oferta.precioCentavos : null;
}

/** Tienda · Etiquetas de un producto: nuevo, usado, crédito y oferta */
export function etiquetasDeProducto(producto: ProductoDelMercado, contexto: ContextoDelMercado): string[] {
  const oferta = precioDeOferta(producto, contexto.ofertas);
  const precio = oferta ?? producto.precioCentavos;
  return [
    ...(producto.condiciones.includes("nuevo") ? ["Brand new"] : []),
    ...(producto.condiciones.includes("usado") ? ["Like new"] : []),
    ...(contexto.credito !== undefined && precio >= contexto.credito.desdeCentavos ? ["Crédito"] : []),
    ...(oferta === null ? [] : ["Oferta"]),
  ];
}

function cumple(producto: ProductoDelMercado, filtros: FiltrosDelMercado, contexto: ContextoDelMercado, omitir: FacetaDelMercado | null): boolean {
  const texto = filtros.texto.toLowerCase();
  const oferta = precioDeOferta(producto, contexto.ofertas);
  const precio = oferta ?? producto.precioCentavos;
  return (
    (texto === "" || `${producto.nombre} ${producto.sku} ${producto.categoriaNombre} ${producto.marca}`.toLowerCase().includes(texto)) &&
    (omitir === "categorias" || filtros.categorias.length === 0 || filtros.categorias.includes(producto.categoria)) &&
    (omitir === "marcas" || filtros.marcas.length === 0 || filtros.marcas.includes(producto.marca)) &&
    (omitir === "capacidades" || filtros.capacidades.length === 0 || (producto.capacidad !== null && filtros.capacidades.includes(producto.capacidad))) &&
    (omitir === "condicion" || filtros.condicion === null || producto.condiciones.includes(filtros.condicion)) &&
    (omitir === "credito" || !filtros.credito || etiquetasDeProducto(producto, contexto).includes("Crédito")) &&
    (omitir === "oferta" || !filtros.oferta || oferta !== null) &&
    (omitir === "soloHoy" || !filtros.soloHoy || producto.total > 0) &&
    (omitir === "precio" || ((filtros.precioMinCentavos === null || precio >= filtros.precioMinCentavos) && (filtros.precioMaxCentavos === null || precio <= filtros.precioMaxCentavos)))
  );
}

/** Tienda · Filtrar y ordenar los productos del marketplace */
export function filtrarMercado<T extends ProductoDelMercado>(productos: readonly T[], filtros: FiltrosDelMercado, contexto: ContextoDelMercado): T[] {
  const precio = (producto: T) => precioDeOferta(producto, contexto.ofertas) ?? producto.precioCentavos;
  const porNombre = (a: T, b: T) => a.nombre.localeCompare(b.nombre, "es", { numeric: true }) || a.id.localeCompare(b.id);
  return productos
    .filter((producto) => cumple(producto, filtros, contexto, null))
    .sort((a, b) => {
      if (filtros.orden === "precio-asc") return precio(a) - precio(b) || porNombre(a, b);
      if (filtros.orden === "precio-desc") return precio(b) - precio(a) || porNombre(a, b);
      return porNombre(a, b);
    });
}

export interface FacetasDelMercado {
  readonly categorias: ReadonlyMap<string, number>;
  readonly marcas: ReadonlyMap<string, number>;
  readonly capacidades: ReadonlyMap<string, number>;
  readonly nuevo: number;
  readonly usado: number;
  readonly credito: number;
  readonly oferta: number;
  readonly hoy: number;
}

/** Tienda · Contar cuántos productos tendría cada opción de filtro, sin contar el propio filtro del grupo */
export function contarFacetas(productos: readonly ProductoDelMercado[], filtros: FiltrosDelMercado, contexto: ContextoDelMercado): FacetasDelMercado {
  const base = (faceta: FacetaDelMercado) => productos.filter((producto) => cumple(producto, filtros, contexto, faceta));
  const contar = (lista: readonly ProductoDelMercado[], clave: (producto: ProductoDelMercado) => string | null) => {
    const conteo = new Map<string, number>();
    for (const producto of lista) {
      const valor = clave(producto);
      if (valor !== null) conteo.set(valor, (conteo.get(valor) ?? 0) + 1);
    }
    return conteo;
  };
  const porCondicion = base("condicion");
  return {
    categorias: contar(base("categorias"), (producto) => producto.categoria),
    marcas: contar(base("marcas"), (producto) => producto.marca),
    capacidades: contar(base("capacidades"), (producto) => producto.capacidad),
    nuevo: porCondicion.filter((producto) => producto.condiciones.includes("nuevo")).length,
    usado: porCondicion.filter((producto) => producto.condiciones.includes("usado")).length,
    credito: base("credito").filter((producto) => etiquetasDeProducto(producto, contexto).includes("Crédito")).length,
    oferta: base("oferta").filter((producto) => precioDeOferta(producto, contexto.ofertas) !== null).length,
    hoy: base("soloHoy").filter((producto) => producto.total > 0).length,
  };
}
