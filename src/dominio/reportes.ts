import { diaLocal } from "./zona-horaria";

export interface LineaVendida {
  readonly pedidoId: string;
  readonly pagadoEn: Date;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly categoria: string;
  readonly productoId: string;
  readonly producto: string;
  readonly sku: string;
  readonly cantidad: number;
  readonly precio: number;
  readonly costo: number;
}

export interface RangoDeReporte {
  readonly desde: string;
  readonly hasta: string;
}

export interface Totales {
  readonly ventas: number;
  readonly costo: number;
  readonly ganancia: number;
  readonly margen: number | null;
  readonly pedidos: number;
  readonly unidades: number;
}

export interface FilaDeReporte {
  readonly clave: string;
  readonly nombre: string;
  readonly sku: string;
  readonly ventas: number;
  readonly costo: number;
  readonly ganancia: number;
  readonly margen: number | null;
  readonly unidades: number;
}

export interface DiaDeReporte {
  readonly dia: string;
  readonly ventas: number;
  readonly costo: number;
  readonly ganancia: number;
  readonly margen: number | null;
  readonly unidades: number;
}

export interface Reporte {
  readonly rango: RangoDeReporte;
  readonly total: Totales;
  readonly porDia: readonly DiaDeReporte[];
  readonly porSucursal: readonly FilaDeReporte[];
  readonly porCategoria: readonly FilaDeReporte[];
  readonly porProducto: readonly FilaDeReporte[];
  readonly masVendidos: readonly FilaDeReporte[];
  readonly menosVendidos: readonly FilaDeReporte[];
}

export const diasPorDefectoDelReporte = 30;
export const diasMaximosDelReporte = 366;
const cuantosEnLosRankings = 5;
const milisegundosPorDia = 86_400_000;
const formatoDeDia = /^(\d{4})-(\d{2})-(\d{2})$/;

function instanteDelDia(dia: string): Date | null {
  const partes = formatoDeDia.exec(dia);
  if (partes === null) {
    return null;
  }
  const instante = new Date(`${dia}T00:00:00Z`);
  return Number.isNaN(instante.getTime()) || instante.toISOString().slice(0, 10) !== dia ? null : instante;
}

/** Reportes · Sumar o restar días a una fecha escrita como AAAA-MM-DD */
export function sumarDias(dia: string, dias: number): string {
  const instante = instanteDelDia(dia);
  if (instante === null) {
    throw new RangeError(`Fecha inválida: ${dia}`);
  }
  return new Date(instante.getTime() + dias * milisegundosPorDia).toISOString().slice(0, 10);
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round(((instanteDelDia(hasta)?.getTime() ?? 0) - (instanteDelDia(desde)?.getTime() ?? 0)) / milisegundosPorDia);
}

/** Reportes · Decidir el rango de fechas del reporte, con los últimos 30 días si falta o no sirve */
export function resolverRangoDeReporte(
  pedido: { readonly desde?: string | undefined; readonly hasta?: string | undefined },
  hoy: string,
): { readonly rango: RangoDeReporte; readonly aviso: string | null } {
  const porDefecto = (aviso: string | null) => ({ rango: { desde: sumarDias(hoy, -(diasPorDefectoDelReporte - 1)), hasta: hoy }, aviso });
  const desdeTexto = pedido.desde ?? "";
  const hastaTexto = pedido.hasta ?? "";
  if (desdeTexto === "" && hastaTexto === "") {
    return porDefecto(null);
  }
  if ((desdeTexto !== "" && instanteDelDia(desdeTexto) === null) || (hastaTexto !== "" && instanteDelDia(hastaTexto) === null)) {
    return porDefecto("Las fechas no son válidas. Mostramos los últimos 30 días.");
  }
  const hasta = hastaTexto === "" ? hoy : hastaTexto;
  const desde = desdeTexto === "" ? sumarDias(hasta, -(diasPorDefectoDelReporte - 1)) : desdeTexto;
  if (desde > hasta) {
    return porDefecto("La fecha inicial es posterior a la final. Mostramos los últimos 30 días.");
  }
  if (diasEntre(desde, hasta) + 1 > diasMaximosDelReporte) {
    return porDefecto("El rango no puede pasar de un año. Mostramos los últimos 30 días.");
  }
  return { rango: { desde, hasta }, aviso: null };
}

export interface AtajoDeFechas extends RangoDeReporte {
  readonly clave: string;
  readonly etiqueta: string;
}

/** Reportes · Ofrecer los rangos de fechas más usados a partir de hoy */
export function atajosDeReporte(hoy: string): readonly AtajoDeFechas[] {
  const primeroDelMes = `${hoy.slice(0, 7)}-01`;
  const finDelMesPasado = sumarDias(primeroDelMes, -1);
  return [
    { clave: "7-dias", etiqueta: "Últimos 7 días", desde: sumarDias(hoy, -6), hasta: hoy },
    { clave: "30-dias", etiqueta: "Últimos 30 días", desde: sumarDias(hoy, -(diasPorDefectoDelReporte - 1)), hasta: hoy },
    { clave: "este-mes", etiqueta: "Este mes", desde: primeroDelMes, hasta: hoy },
    { clave: "mes-pasado", etiqueta: "Mes pasado", desde: `${finDelMesPasado.slice(0, 7)}-01`, hasta: finDelMesPasado },
  ];
}

function margenDe(ventas: number, ganancia: number): number | null {
  return ventas === 0 ? null : Math.round((ganancia / ventas) * 1000) / 10;
}

interface Acumulado {
  nombre: string;
  sku: string;
  ventas: number;
  costo: number;
  unidades: number;
}

function acumular(mapa: Map<string, Acumulado>, clave: string, nombre: string, sku: string, linea: LineaVendida): void {
  const actual = mapa.get(clave) ?? { nombre, sku, ventas: 0, costo: 0, unidades: 0 };
  actual.ventas += linea.precio * linea.cantidad;
  actual.costo += linea.costo * linea.cantidad;
  actual.unidades += linea.cantidad;
  mapa.set(clave, actual);
}

function aFilas(mapa: Map<string, Acumulado>): FilaDeReporte[] {
  return [...mapa.entries()]
    .map(([clave, fila]) => ({ clave, nombre: fila.nombre, sku: fila.sku, ventas: fila.ventas, costo: fila.costo, ganancia: fila.ventas - fila.costo, margen: margenDe(fila.ventas, fila.ventas - fila.costo), unidades: fila.unidades }))
    .sort((a, b) => b.ventas - a.ventas || a.nombre.localeCompare(b.nombre) || a.clave.localeCompare(b.clave));
}

function porUnidades(a: FilaDeReporte, b: FilaDeReporte): number {
  return b.unidades - a.unidades || b.ventas - a.ventas || a.nombre.localeCompare(b.nombre) || a.clave.localeCompare(b.clave);
}

/** Reportes · Armar las ventas, la ganancia y los rankings de un rango de fechas */
export function armarReporte(lineas: readonly LineaVendida[], rango: RangoDeReporte, zonaHoraria: string): Reporte {
  const dias = new Map<string, Acumulado>();
  for (let dia = rango.desde; dia <= rango.hasta; dia = sumarDias(dia, 1)) {
    dias.set(dia, { nombre: dia, sku: "", ventas: 0, costo: 0, unidades: 0 });
  }
  const sucursales = new Map<string, Acumulado>();
  const categorias = new Map<string, Acumulado>();
  const productos = new Map<string, Acumulado>();
  const pedidos = new Set<string>();
  let ventas = 0;
  let costo = 0;
  let unidades = 0;
  for (const linea of lineas) {
    const dia = diaLocal(linea.pagadoEn, zonaHoraria);
    if (!dias.has(dia)) {
      continue;
    }
    acumular(dias, dia, dia, "", linea);
    acumular(sucursales, linea.sucursalId, linea.sucursal, "", linea);
    acumular(categorias, linea.categoria, linea.categoria, "", linea);
    acumular(productos, linea.productoId, linea.producto, linea.sku, linea);
    pedidos.add(linea.pedidoId);
    ventas += linea.precio * linea.cantidad;
    costo += linea.costo * linea.cantidad;
    unidades += linea.cantidad;
  }
  const porProducto = aFilas(productos);
  const ranking = [...porProducto].sort(porUnidades);
  const masVendidos = ranking.slice(0, cuantosEnLosRankings);
  const menosVendidos = ranking.slice(cuantosEnLosRankings).reverse().slice(0, cuantosEnLosRankings);
  return {
    rango,
    total: { ventas, costo, ganancia: ventas - costo, margen: margenDe(ventas, ventas - costo), pedidos: pedidos.size, unidades },
    porDia: [...dias.entries()].map(([dia, fila]) => ({ dia, ventas: fila.ventas, costo: fila.costo, ganancia: fila.ventas - fila.costo, margen: margenDe(fila.ventas, fila.ventas - fila.costo), unidades: fila.unidades })),
    porSucursal: aFilas(sucursales),
    porCategoria: aFilas(categorias),
    porProducto,
    masVendidos,
    menosVendidos,
  };
}
