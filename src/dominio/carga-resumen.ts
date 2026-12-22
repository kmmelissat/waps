import { buscarSucursal, type SucursalConocida } from "./carga-sucursales";
import { claveDeComparacion, leerCantidad, leerMontoEnCentavos, limpiarTexto } from "./carga-texto";
import { normalizarSku, skuPropuestoDe, type EstadoDeFila, type ReglasDeCarga } from "./carga-validacion";

export interface FilaParaResumir {
  readonly rastreo: ReglasDeCarga["rastreo"];
  readonly estado: EstadoDeFila;
  readonly valores: Readonly<Record<string, string>>;
}

export interface Totales {
  readonly equipos: number;
  readonly unidades: number;
  readonly costoCentavos: number;
}

export interface ResumenDeProducto extends Totales {
  readonly sku: string;
  readonly nombre: string;
}

export interface ResumenDeSucursal extends Totales {
  readonly codigo: string;
  readonly nombre: string;
  readonly productos: readonly ResumenDeProducto[];
}

export interface ResumenPorSucursal extends Totales {
  readonly sucursales: readonly ResumenDeSucursal[];
}

interface ContextoDeResumen {
  readonly sucursales: readonly SucursalConocida[];
  readonly aceptadas: ReadonlyMap<string, string>;
}

interface Aporte extends Totales {
  readonly sucursal: string;
  readonly sku: string;
  readonly nombre: string;
}

function codigoDeSucursal(texto: string, contexto: ContextoDeResumen): string {
  const lectura = buscarSucursal(texto, contexto.sucursales);
  if (lectura.tipo === "exacta" || lectura.tipo === "variante") {
    return lectura.codigo;
  }
  const aceptada = contexto.aceptadas.get(claveDeComparacion(texto));
  if (aceptada === undefined) {
    throw new Error(`Una fila que entra trae la sucursal «${texto}», que no se reconoce`);
  }
  return aceptada;
}

function aporteDe(fila: FilaParaResumir, contexto: ContextoDeResumen): Aporte {
  const nombre = limpiarTexto(fila.valores.producto ?? "");
  const escrito = normalizarSku(fila.valores.sku ?? "");
  const sku = escrito === "" ? skuPropuestoDe(nombre) : escrito;
  const costo = leerMontoEnCentavos(fila.valores.costo ?? "");
  const cantidad = fila.rastreo === "por_unidad" ? ({ ok: true, valor: 1 } as const) : leerCantidad(fila.valores.cantidad ?? "");
  if (!costo.ok || !cantidad.ok) {
    throw new Error(`Una fila que entra trae un costo o una cantidad que no se puede leer (${sku})`);
  }
  return {
    sucursal: codigoDeSucursal(fila.valores.sucursal ?? "", contexto),
    sku,
    nombre: nombre === "" ? sku : nombre,
    equipos: fila.rastreo === "por_unidad" ? 1 : 0,
    unidades: fila.rastreo === "por_unidad" ? 0 : cantidad.valor,
    costoCentavos: costo.centavos * cantidad.valor,
  };
}

function sumarTotales(partes: readonly Totales[]): Totales {
  return partes.reduce<Totales>(
    (suma, parte) => ({ equipos: suma.equipos + parte.equipos, unidades: suma.unidades + parte.unidades, costoCentavos: suma.costoCentavos + parte.costoCentavos }),
    { equipos: 0, unidades: 0, costoCentavos: 0 },
  );
}

function productosDe(aportes: readonly Aporte[]): readonly ResumenDeProducto[] {
  const porSku = new Map<string, Aporte[]>();
  for (const aporte of aportes) {
    const grupo = porSku.get(aporte.sku);
    if (grupo === undefined) {
      porSku.set(aporte.sku, [aporte]);
    } else {
      grupo.push(aporte);
    }
  }
  return [...porSku.entries()]
    .map(([sku, grupo]) => ({ sku, nombre: grupo[0]?.nombre ?? sku, ...sumarTotales(grupo) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.sku.localeCompare(b.sku, "es"));
}

/** Carga · Resumir las filas que entran por sucursal y producto: equipos, unidades y valor al costo */
export function resumirPorSucursalYProducto(filas: readonly FilaParaResumir[], contexto: ContextoDeResumen): ResumenPorSucursal {
  const aportes = filas.filter((fila) => fila.estado === "lista" || fila.estado === "aviso").map((fila) => aporteDe(fila, contexto));
  const sucursales = contexto.sucursales.flatMap((sucursal) => {
    const deLaSucursal = aportes.filter((aporte) => aporte.sucursal === sucursal.codigo);
    return deLaSucursal.length === 0 ? [] : [{ codigo: sucursal.codigo, nombre: sucursal.nombre, ...sumarTotales(deLaSucursal), productos: productosDe(deLaSucursal) }];
  });
  return { ...sumarTotales(aportes), sucursales };
}
