import { cantidad, multiplicar, restar } from "../dinero";
import { compararQuiebres, type EvaluacionDeQuiebre } from "../quiebres";
import type { OrigenDeLaRegla } from "../reglas-de-reorden";
import type { Centavos } from "../tipos";
import type { ClaseDeAtraso, DatoFaltante, Propuesta } from "./propuestas";

export interface ExistenciaEvaluada {
  readonly productoId: string;
  readonly producto: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly disponible: number;
  readonly enCamino: number;
  readonly regla: { readonly origen: OrigenDeLaRegla };
  readonly evaluacion: EvaluacionDeQuiebre;
}

export interface Suministro {
  readonly proveedor: { readonly id: string; readonly nombre: string } | null;
  readonly costoUnitario: Centavos | null;
}

export interface PedidoAtrasado {
  readonly pedidoId: string;
  readonly codigo: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly clase: ClaseDeAtraso;
  readonly horas: number;
}

export interface ProductoDescuadrado {
  readonly productoId: string;
  readonly producto: string;
}

export interface EntradaDelAgente {
  readonly existencias: readonly ExistenciaEvaluada[];
  readonly suministros: ReadonlyMap<string, Suministro>;
  readonly pedidosAtrasados: readonly PedidoAtrasado[];
  readonly discrepancias: readonly ProductoDescuadrado[];
  readonly presupuestoDeCompras: Centavos;
}

type AvisoDeFaltantes = Extract<Propuesta, { motivo: "faltan_datos" }>["items"][number];

interface Sobrante {
  readonly fila: ExistenciaEvaluada;
  readonly puntoDeReorden: number;
  libre: number;
}

function porUrgencia(a: ExistenciaEvaluada, b: ExistenciaEvaluada): number {
  return compararQuiebres(a.evaluacion, b.evaluacion) || a.productoId.localeCompare(b.productoId) || a.sucursalId.localeCompare(b.sucursalId);
}

function sobrantesPorProducto(filas: readonly ExistenciaEvaluada[]): Map<string, Sobrante[]> {
  const sobrantes = new Map<string, Sobrante[]>();
  for (const fila of filas) {
    const { estado, puntoDeReorden } = fila.evaluacion;
    if (estado !== "bien" || puntoDeReorden === null || fila.regla.origen === "defecto") {
      continue;
    }
    const libre = fila.disponible - puntoDeReorden - 1;
    if (libre > 0) {
      sobrantes.set(fila.productoId, [...(sobrantes.get(fila.productoId) ?? []), { fila, puntoDeReorden, libre }]);
    }
  }
  for (const lista of sobrantes.values()) {
    lista.sort((a, b) => b.libre - a.libre || a.fila.sucursalId.localeCompare(b.fila.sucursalId));
  }
  return sobrantes;
}

/** Agente · Detectar qué comprar, qué trasladar y qué avisar, con cantidades y montos calculados por el código */
export function detectarPropuestas(entrada: EntradaDelAgente): Propuesta[] {
  const propuestas: Propuesta[] = [];
  const descuadrados = new Map(entrada.discrepancias.map((discrepancia) => [discrepancia.productoId, discrepancia.producto]));
  for (const [productoId, producto] of [...descuadrados].sort(([a], [b]) => a.localeCompare(b))) {
    propuestas.push({ tipo: "aviso", motivo: "inventario_no_cuadra", productoId, producto });
  }

  const filas = entrada.existencias.filter((fila) => !descuadrados.has(fila.productoId)).sort(porUrgencia);
  const sobrantes = sobrantesPorProducto(filas);
  let presupuesto = entrada.presupuestoDeCompras;
  const faltantes: AvisoDeFaltantes[] = [];

  for (const fila of filas) {
    const { productoId, producto, sucursalId, sucursal, disponible, enCamino } = fila;
    const { estado, puntoDeReorden, cantidadSugerida, diasQueAlcanza } = fila.evaluacion;
    const enSucursal = { productoId, producto, sucursalId, sucursal };
    if (estado === "sin_historial" || puntoDeReorden === null) {
      faltantes.push({ ...enSucursal, faltan: ["historial_de_ventas"] });
      continue;
    }
    if (estado === "bien" || disponible + enCamino > puntoDeReorden) {
      continue;
    }

    const suministro = entrada.suministros.get(productoId);
    const proveedor = suministro?.proveedor ?? null;
    const costoUnitario = suministro?.costoUnitario ?? null;
    const sinRegla = fila.regla.origen === "defecto";
    let falta = cantidadSugerida - enCamino;
    let cubierto = disponible + enCamino;

    for (const sobrante of sinRegla ? [] : (sobrantes.get(productoId) ?? [])) {
      const mover = Math.min(falta, sobrante.libre);
      if (mover <= 0) {
        continue;
      }
      sobrante.libre -= mover;
      falta -= mover;
      cubierto += mover;
      propuestas.push({
        tipo: "traslado",
        productoId,
        producto,
        origenId: sobrante.fila.sucursalId,
        origen: sobrante.fila.sucursal,
        destinoId: sucursalId,
        destino: sucursal,
        cantidad: mover,
        disponibleOrigen: sobrante.fila.disponible,
        puntoDeReordenOrigen: sobrante.puntoDeReorden,
        disponibleDestino: disponible,
        puntoDeReordenDestino: puntoDeReorden,
      });
    }
    if (cubierto > puntoDeReorden) {
      continue;
    }

    if (sinRegla || proveedor === null || costoUnitario === null) {
      const faltan: DatoFaltante[] = [];
      if (sinRegla) {
        faltan.push("regla_de_reorden");
      }
      if (proveedor === null) {
        faltan.push("proveedor");
      }
      if (costoUnitario === null) {
        faltan.push("costo");
      }
      faltantes.push({ ...enSucursal, faltan });
      continue;
    }

    const costoTotal = multiplicar(costoUnitario, cantidad(falta));
    if (presupuesto <= 0 || costoTotal > presupuesto) {
      propuestas.push({ tipo: "aviso", motivo: "presupuesto", ...enSucursal, disponible });
      continue;
    }
    presupuesto = restar(presupuesto, costoTotal);
    propuestas.push({
      tipo: "compra",
      ...enSucursal,
      cantidad: falta,
      proveedorId: proveedor.id,
      proveedor: proveedor.nombre,
      costoUnitario,
      costoTotal,
      disponible,
      enCamino,
      puntoDeReorden,
      diasQueAlcanza,
    });
  }

  if (faltantes.length > 0) {
    propuestas.push({ tipo: "aviso", motivo: "faltan_datos", items: faltantes });
  }

  const atrasados = [...entrada.pedidosAtrasados].sort((a, b) => b.horas - a.horas || a.pedidoId.localeCompare(b.pedidoId));
  for (const pedido of atrasados) {
    propuestas.push({
      tipo: "aviso",
      motivo: "pedido_atrasado",
      pedidoId: pedido.pedidoId,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: pedido.sucursal,
      clase: pedido.clase,
      horas: pedido.horas,
    });
  }
  return propuestas;
}
