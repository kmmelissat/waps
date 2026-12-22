export interface LineaPedidaDelCarrito {
  readonly productoId: string;
  readonly cantidad: number;
  readonly precioVisto?: number | undefined;
}

export interface ProductoDelCarrito {
  readonly id: string;
  readonly sku?: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly precioCentavos: number;
  readonly porUnidad: boolean;
  readonly disponiblePorSucursal: Readonly<Record<string, number>>;
}

export type EstadoDeLineaDelCarrito = "ok" | "ya_no_hay" | "no_disponible";

export interface LineaEvaluada {
  readonly productoId: string;
  readonly cantidad: number;
  readonly estado: EstadoDeLineaDelCarrito;
  readonly precioCambio: { readonly antes: number; readonly ahora: number } | null;
  readonly subtotalCentavos: number;
  readonly maximo: number;
}

export interface CarritoEvaluado {
  readonly lineas: readonly LineaEvaluada[];
  readonly totalCentavos: number;
  readonly sucursalesConTodo: readonly string[];
  readonly puedeContinuar: boolean;
}

/** Carrito · Precio que se cobra: el de oferta si es menor al de lista, y si no el de lista */
export function precioCobrado(listaCentavos: number, ofertaCentavos: number | undefined): number {
  return ofertaCentavos !== undefined && ofertaCentavos < listaCentavos ? ofertaCentavos : listaCentavos;
}

/** Carrito · Aplicar las ofertas vigentes (por SKU) a los productos de un carrito, sin tocar los originales */
export function aplicarOfertasAlCarrito(
  productos: ReadonlyMap<string, ProductoDelCarrito>,
  ofertas: readonly { readonly sku: string; readonly precioCentavos: number }[],
): Map<string, ProductoDelCarrito> {
  const porSku = new Map(ofertas.map((oferta) => [oferta.sku.toLowerCase(), oferta.precioCentavos]));
  return new Map(
    [...productos].map(([id, producto]) => [
      id,
      producto.sku === undefined ? producto : { ...producto, precioCentavos: precioCobrado(producto.precioCentavos, porSku.get(producto.sku.toLowerCase())) },
    ]),
  );
}

function disponibleEn(producto: ProductoDelCarrito, sucursalId: string): number {
  return producto.disponiblePorSucursal[sucursalId] ?? 0;
}

/** Carrito · Revisar cada línea contra el catálogo y decir qué sucursales tienen todo junto */
export function evaluarCarrito(
  lineas: readonly LineaPedidaDelCarrito[],
  productos: ReadonlyMap<string, ProductoDelCarrito>,
  sucursalesIds: readonly string[],
): CarritoEvaluado {
  const juntas = new Map<string, { cantidad: number; precioVisto: number | undefined }>();
  for (const linea of lineas) {
    const previa = juntas.get(linea.productoId);
    juntas.set(linea.productoId, { cantidad: (previa?.cantidad ?? 0) + linea.cantidad, precioVisto: previa?.precioVisto ?? linea.precioVisto });
  }
  const evaluadas: LineaEvaluada[] = [...juntas].map(([productoId, pedida]) => {
    const producto = productos.get(productoId);
    if (producto === undefined) {
      return { productoId, cantidad: pedida.cantidad, estado: "no_disponible", precioCambio: null, subtotalCentavos: 0, maximo: 0 };
    }
    const cantidad = producto.porUnidad ? 1 : pedida.cantidad;
    const maximo = Math.max(0, ...sucursalesIds.map((sucursalId) => disponibleEn(producto, sucursalId)));
    const estado: EstadoDeLineaDelCarrito = maximo >= cantidad ? "ok" : "ya_no_hay";
    return {
      productoId,
      cantidad,
      estado,
      precioCambio:
        pedida.precioVisto !== undefined && pedida.precioVisto !== producto.precioCentavos
          ? { antes: pedida.precioVisto, ahora: producto.precioCentavos }
          : null,
      subtotalCentavos: estado === "ok" ? producto.precioCentavos * cantidad : 0,
      maximo,
    };
  });
  const todoBien = evaluadas.length > 0 && evaluadas.every((linea) => linea.estado === "ok");
  const sucursalesConTodo = todoBien
    ? sucursalesIds.filter((sucursalId) =>
        evaluadas.every((linea) => {
          const producto = productos.get(linea.productoId);
          return producto !== undefined && disponibleEn(producto, sucursalId) >= linea.cantidad;
        }),
      )
    : [];
  return {
    lineas: evaluadas,
    totalCentavos: evaluadas.reduce((suma, linea) => suma + linea.subtotalCentavos, 0),
    sucursalesConTodo,
    puedeContinuar: todoBien && sucursalesConTodo.length > 0,
  };
}
