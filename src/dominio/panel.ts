export interface ExistenciaPlana {
  readonly productoId: string;
  readonly sku: string;
  readonly producto: string;
  readonly categoria: string;
  readonly sucursalId: string;
  readonly disponible: number;
  readonly reservada: number;
}

export interface ProductoAgrupado {
  readonly productoId: string;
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
      productoId: primera.productoId,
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

/** Pedidos · Saber si un pedido cancelado lo canceló el sistema al vencer su plazo */
export function esPedidoVencido(
  estado: string,
  cambioACancelado: { readonly de: string | null; readonly usuarioId: string | null; readonly motivo?: string | null | undefined } | undefined,
  reglas: { readonly sinPagar: string; readonly cancelado: string; readonly motivoDeVencimiento?: string | undefined },
): boolean {
  if (estado !== reglas.cancelado || cambioACancelado === undefined || cambioACancelado.de !== reglas.sinPagar || cambioACancelado.usuarioId !== null) {
    return false;
  }
  const motivo = cambioACancelado.motivo ?? null;
  return motivo === null || reglas.motivoDeVencimiento === undefined || motivo === reglas.motivoDeVencimiento;
}

/** Pedidos · Decir hace cuánto terminó el plazo para pagar un pedido */
export function plazoVencidoHace(creadoEn: Date, ahora: Date, horasParaPagar: number): string {
  const minutos = Math.max(1, Math.floor((ahora.getTime() - creadoEn.getTime() - horasParaPagar * 3_600_000) / 60_000));
  if (minutos < 60) {
    return `Venció hace ${minutos} min`;
  }
  const horas = Math.floor(minutos / 60);
  if (horas < 24) {
    return `Venció hace ${horas} h`;
  }
  const dias = Math.floor(horas / 24);
  return `Venció hace ${dias} ${dias === 1 ? "día" : "días"}`;
}

export interface ProductoDeUnPedido {
  readonly nombre: string;
  readonly cantidad: number;
}

/** Pedidos · Resumir los productos de un pedido con el principal y cuántos más lleva */
export function resumirProductos(productos: readonly ProductoDeUnPedido[]): string {
  const [principal, ...otros] = productos;
  if (principal === undefined) {
    return "Sin productos";
  }
  const nombre = principal.cantidad > 1 ? `${principal.cantidad} × ${principal.nombre}` : principal.nombre;
  return otros.length === 0 ? nombre : `${nombre} +${otros.length} más`;
}

export interface ExistenciaPorSucursal {
  readonly sku: string;
  readonly producto: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly disponible: number;
}

export interface SugerenciaDeTraslado {
  readonly sku: string;
  readonly producto: string;
  readonly desde: string;
  readonly hacia: string;
  readonly disponibleDesde: number;
  readonly cantidad: number;
}

/** Inventario · Sugerir mover producto de una sucursal que tiene de sobra a una que no tiene */
export function sugerirTraslados(filas: readonly ExistenciaPorSucursal[], umbral: number, maximo: number): SugerenciaDeTraslado[] {
  const porSku = new Map<string, ExistenciaPorSucursal[]>();
  for (const fila of filas) {
    porSku.set(fila.sku, [...(porSku.get(fila.sku) ?? []), fila]);
  }
  const sugerencias: SugerenciaDeTraslado[] = [];
  const sobraMinimo = umbral * 2 + 1;
  for (const deUnProducto of porSku.values()) {
    const restante = new Map(deUnProducto.map((fila) => [fila.sucursalId, fila.disponible]));
    for (const receptora of deUnProducto.filter((fila) => fila.disponible === 0)) {
      const donante = deUnProducto.reduce<ExistenciaPorSucursal | undefined>(
        (mejor, fila) => ((restante.get(fila.sucursalId) ?? 0) > (restante.get(mejor?.sucursalId ?? "") ?? -1) ? fila : mejor),
        undefined,
      );
      const disponible = restante.get(donante?.sucursalId ?? "") ?? 0;
      if (donante === undefined || disponible < sobraMinimo) {
        continue;
      }
      const cantidad = Math.min(3, Math.max(1, Math.floor((disponible - umbral) / 2)));
      restante.set(donante.sucursalId, disponible - cantidad);
      sugerencias.push({ sku: receptora.sku, producto: receptora.producto, desde: donante.sucursal, hacia: receptora.sucursal, disponibleDesde: disponible, cantidad });
    }
  }
  return sugerencias.sort((a, b) => b.disponibleDesde - a.disponibleDesde || a.producto.localeCompare(b.producto, "es")).slice(0, maximo);
}

/** Pedidos · Elegir las reservas cuyo plazo para pagar termina pronto, la más urgente primero */
export function reservasPorVencer<T extends { readonly creadoEn: Date }>(
  reservas: readonly T[],
  ahora: Date,
  horasParaPagar: number,
  ventanaEnHoras: number,
): (T & { readonly horasRestantes: number })[] {
  return reservas
    .map((reserva) => ({ ...reserva, horasRestantes: Math.ceil((reserva.creadoEn.getTime() + horasParaPagar * 3_600_000 - ahora.getTime()) / 3_600_000) }))
    .filter((reserva) => reserva.horasRestantes > 0 && reserva.horasRestantes <= ventanaEnHoras)
    .sort((a, b) => a.horasRestantes - b.horasRestantes);
}

/** Pedidos · Mostrar una fecha con día, mes y hora en la zona del comercio */
export function fechaCorta(fecha: Date, zonaHoraria: string): string {
  const partes = new Intl.DateTimeFormat("es-SV", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zonaHoraria }).formatToParts(fecha);
  const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value ?? "";
  return `${valor("day")} ${valor("month").replace(".", "")} ${valor("hour")}:${valor("minute")}`;
}
