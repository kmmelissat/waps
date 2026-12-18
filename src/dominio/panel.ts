export interface ExistenciaPlana {
  readonly sku: string;
  readonly producto: string;
  readonly categoria: string;
  readonly sucursalId: string;
  readonly disponible: number;
  readonly reservada: number;
}

export interface ProductoAgrupado {
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly porSucursal: Readonly<Record<string, { readonly disponible: number; readonly reservada: number }>>;
  readonly disponible: number;
  readonly reservada: number;
}

export interface ResumenDeExistencias {
  readonly unidades: number;
  readonly reservadas: number;
  readonly porAgotarse: number;
  readonly agotados: number;
  readonly porReponer: readonly ProductoAgrupado[];
  readonly unidadesPorSucursal: Readonly<Record<string, number>>;
}

/** Inventario · Agrupar las existencias en una fila por producto con sus sucursales */
export function agruparExistencias(filas: readonly ExistenciaPlana[]): ProductoAgrupado[] {
  const porSku = new Map<string, ExistenciaPlana[]>();
  for (const fila of filas) {
    porSku.set(fila.sku, [...(porSku.get(fila.sku) ?? []), fila]);
  }
  const grupos = [...porSku.values()].map((deUnProducto) => {
    const primera = deUnProducto[0];
    if (primera === undefined) {
      throw new RangeError("Un producto sin filas");
    }
    return {
      sku: primera.sku,
      nombre: primera.producto,
      categoria: primera.categoria,
      porSucursal: Object.fromEntries(deUnProducto.map((fila) => [fila.sucursalId, { disponible: fila.disponible, reservada: fila.reservada }])),
      disponible: deUnProducto.reduce((suma, fila) => suma + fila.disponible, 0),
      reservada: deUnProducto.reduce((suma, fila) => suma + fila.reservada, 0),
    };
  });
  return grupos.sort((a, b) => Number(a.disponible === 0) - Number(b.disponible === 0) || a.nombre.localeCompare(b.nombre, "es"));
}

/** Inventario · Resumir lo disponible, lo reservado y lo que se está agotando */
export function resumirExistencias(productos: readonly ProductoAgrupado[], umbral: number): ResumenDeExistencias {
  const unidadesPorSucursal: Record<string, number> = {};
  for (const producto of productos) {
    for (const [sucursalId, valores] of Object.entries(producto.porSucursal)) {
      unidadesPorSucursal[sucursalId] = (unidadesPorSucursal[sucursalId] ?? 0) + valores.disponible;
    }
  }
  const enRiesgo = productos.filter((producto) => producto.disponible <= umbral).sort((a, b) => a.disponible - b.disponible || a.nombre.localeCompare(b.nombre, "es"));
  return {
    unidades: productos.reduce((suma, producto) => suma + producto.disponible, 0),
    reservadas: productos.reduce((suma, producto) => suma + producto.reservada, 0),
    porAgotarse: productos.filter((producto) => producto.disponible > 0 && producto.disponible <= umbral).length,
    agotados: productos.filter((producto) => producto.disponible === 0).length,
    porReponer: enRiesgo.slice(0, 5),
    unidadesPorSucursal,
  };
}

/** Pedidos · Decir hace cuánto se creó un pedido */
export function antiguedad(creadoEn: Date, ahora: Date): string {
  const minutos = Math.max(0, Math.floor((ahora.getTime() - creadoEn.getTime()) / 60_000));
  if (minutos < 60) {
    return `Hace ${Math.max(minutos, 1)} min`;
  }
  const horas = Math.floor(minutos / 60);
  if (horas < 24) {
    return `Hace ${horas} h`;
  }
  const dias = Math.floor(horas / 24);
  return dias === 1 ? "Ayer" : `Hace ${dias} días`;
}

/** Pedidos · Decir cuánto falta para que venza la reserva de un pedido */
export function plazoRestante(creadoEn: Date, ahora: Date, horasParaPagar: number): string {
  const restantes = Math.ceil((creadoEn.getTime() + horasParaPagar * 3_600_000 - ahora.getTime()) / 3_600_000);
  return restantes > 0 ? `Vence en ${restantes} h` : "Plazo vencido";
}
