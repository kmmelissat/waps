import { eq, inArray } from "drizzle-orm";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { identificadorCumpleValidacion } from "@/dominio/identificador";
import type { Condicion } from "@/dominio/tipos";
import type { Transaccion } from "../cliente";
import { categoria, movimientoInventario, producto, unidad } from "../esquema";
import { recibirPorCantidadEn } from "./por-cantidad";

export interface EntradaDeCarga {
  readonly clave: string;
  readonly productoId: string;
  readonly sucursalId: string;
  readonly tipo: "unidad" | "cantidad";
  readonly identificador: string | null;
  readonly condicion: Condicion | null;
  readonly grado: string | null;
  readonly cantidad: number;
  readonly costoCentavos: number;
}

export interface RegistroDeEntradaDeCarga {
  readonly unidadId: string | null;
  readonly movimientoId: string;
}

const filasPorBloque = 500;
const motivoDeCarga = "Carga inicial";

function enBloques<T>(elementos: readonly T[]): T[][] {
  const bloques: T[][] = [];
  for (let desde = 0; desde < elementos.length; desde += filasPorBloque) {
    bloques.push(elementos.slice(desde, desde + filasPorBloque));
  }
  return bloques;
}

async function comprobarRastreoEIdentificadores(tx: Transaccion, entradas: readonly EntradaDeCarga[]): Promise<void> {
  const ids = [...new Set(entradas.map((entrada) => entrada.productoId))];
  const categorias = await tx
    .select({ id: producto.id, rastreo: categoria.rastreo, validacion: categoria.validacionIdentificador })
    .from(producto)
    .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
    .where(inArray(producto.id, ids));
  const porProducto = new Map(categorias.map((fila) => [fila.id, fila]));
  for (const entrada of entradas) {
    const reglas = porProducto.get(entrada.productoId);
    if (reglas === undefined) {
      throw new Error(`La carga trae un producto que no existe (${entrada.clave})`);
    }
    const esperado = entrada.tipo === "unidad" ? "por_unidad" : "por_cantidad";
    if (reglas.rastreo !== esperado) {
      throw new Error(`La fila ${entrada.clave} se rastrea de otra forma que su categoría`);
    }
    if (entrada.tipo === "unidad" && (entrada.identificador === null || !identificadorCumpleValidacion(reglas.validacion, entrada.identificador))) {
      throw new Error(`La fila ${entrada.clave} trae un identificador que no cumple la validación de su categoría`);
    }
  }
}

/** Inventario · Recibir de una vez los equipos y las cantidades de una carga inicial, todo en la transacción que ya está abierta */
export async function registrarEntradasDeCarga(
  tx: Transaccion,
  cargaId: string,
  entradas: readonly EntradaDeCarga[],
  usuarioId?: string,
): Promise<ReadonlyMap<string, RegistroDeEntradaDeCarga>> {
  await comprobarRastreoEIdentificadores(tx, entradas);
  const registros = new Map<string, RegistroDeEntradaDeCarga>();

  for (const bloque of enBloques(entradas.filter((entrada) => entrada.tipo === "unidad"))) {
    const creadas = await tx
      .insert(unidad)
      .values(
        bloque.map((entrada) => ({
          productoId: entrada.productoId,
          sucursalId: entrada.sucursalId,
          identificador: entrada.identificador ?? "",
          condicion: entrada.condicion ?? "nuevo",
          grado: entrada.grado,
          costoCentavos: entrada.costoCentavos,
        })),
      )
      .returning({ id: unidad.id, identificador: unidad.identificador });
    const unidadPorIdentificador = new Map(creadas.map((creada) => [creada.identificador, creada.id]));
    const movimientos = await tx
      .insert(movimientoInventario)
      .values(
        bloque.map((entrada) => ({
          tipo: "entrada",
          productoId: entrada.productoId,
          sucursalId: entrada.sucursalId,
          unidadId: unidadPorIdentificador.get(entrada.identificador ?? "") ?? null,
          cantidad: 1,
          costoUnitarioCentavos: entrada.costoCentavos,
          cargaId,
          motivo: motivoDeCarga,
          usuarioId: usuarioId ?? null,
        })),
      )
      .returning({ id: movimientoInventario.id, unidadId: movimientoInventario.unidadId });
    const movimientoPorUnidad = new Map(movimientos.map((movimiento) => [movimiento.unidadId, movimiento.id]));
    for (const entrada of bloque) {
      const unidadId = unidadPorIdentificador.get(entrada.identificador ?? "") ?? null;
      const movimientoId = movimientoPorUnidad.get(unidadId);
      if (unidadId === null || movimientoId === undefined) {
        throw new Error(`No se pudo ligar la fila ${entrada.clave} con lo que se creó`);
      }
      registros.set(entrada.clave, { unidadId, movimientoId });
    }
  }

  for (const entrada of entradas.filter((candidata) => candidata.tipo === "cantidad")) {
    const resultado = await recibirPorCantidadEn(tx, {
      productoId: entrada.productoId,
      sucursalId: entrada.sucursalId,
      cantidad: cantidadPositiva(entrada.cantidad),
      costoUnitarioCentavos: centavosNoNegativos(entrada.costoCentavos),
      cargaId,
      motivo: motivoDeCarga,
      ...(usuarioId === undefined ? {} : { usuarioId }),
    });
    if (!resultado.ok) {
      throw new Error(`No se pudo recibir la fila ${entrada.clave}: ${resultado.motivo}`);
    }
    registros.set(entrada.clave, { unidadId: null, movimientoId: resultado.movimientoId });
  }
  return registros;
}
