import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import type { SucursalConocida } from "@/dominio/carga-sucursales";
import { resumirCarga, validarFilas, type FilaLeida, type FilaValidada, type ReglasDeCarga } from "@/dominio/carga-validacion";
import type { Ejecutor, Transaccion } from "../cliente";
import { cargaInicial, cargaInicialFila, categoria, producto, sucursal } from "../esquema";
import { registrarEntradasDeCarga, type EntradaDeCarga } from "../inventario/por-lote";
import { rechazo, type Rechazo } from "../inventario/resultado";
import { cambiarEstadoDeCarga } from "./cambiar-estado";
import { contextoDeCarga } from "./contexto";

export interface HojaDeCarga {
  readonly categoriaCodigo: string;
  readonly reglas: ReglasDeCarga;
}

export interface DatosParaAplicar {
  readonly cargaId: string;
  readonly usuarioId: string;
  readonly hojas: Readonly<Record<string, HojaDeCarga>>;
  readonly sucursales: readonly SucursalConocida[];
  readonly sucursalesAceptadas: ReadonlyMap<string, string>;
}

export interface ResumenAplicado {
  readonly entran: number;
  readonly noEntran: number;
  readonly productosCreados: number;
  readonly equipos: number;
  readonly porCantidad: number;
}

type FilaGuardada = typeof cargaInicialFila.$inferSelect;

const valoresDeFila = z.record(z.string(), z.string());

function entra(resultado: string): boolean {
  return resultado === "lista" || resultado === "aviso";
}

/** Cargas · Volver a revisar las filas guardadas de una carga con sus valores originales, hoja por hoja */
export async function revisarFilas(tx: Transaccion, filas: readonly FilaGuardada[], datos: DatosParaAplicar): Promise<Map<string, FilaValidada>> {
  const revisadas = new Map<string, FilaValidada>();
  const hojas = [...new Set(filas.map((fila) => fila.hoja))];
  for (const hoja of hojas) {
    const definicion = datos.hojas[hoja];
    if (definicion === undefined) {
      throw new Error(`La hoja «${hoja}» no tiene una categoría asignada`);
    }
    const deLaHoja = filas.filter((fila) => fila.hoja === hoja);
    const leidas: FilaLeida[] = deLaHoja.map((fila) => ({ hoja: fila.hoja, numero: fila.numero, valores: valoresDeFila.parse(fila.datosOriginales) }));
    const contexto = await contextoDeCarga(tx, { reglas: definicion.reglas, sucursales: datos.sucursales, sucursalesAceptadas: datos.sucursalesAceptadas }, leidas);
    const validadas = validarFilas(leidas, contexto);
    deLaHoja.forEach((fila, indice) => {
      const validada = validadas[indice];
      if (validada === undefined) {
        throw new Error("La revisión no devolvió una fila");
      }
      revisadas.set(fila.id, validada);
    });
  }
  return revisadas;
}

async function guardarResultados(tx: Transaccion, revisadas: ReadonlyMap<string, FilaValidada>, enlaces: ReadonlyMap<string, { readonly unidadId: string | null; readonly movimientoId: string }>): Promise<void> {
  for (const [filaId, validada] of revisadas) {
    const enlace = enlaces.get(filaId);
    await tx
      .update(cargaInicialFila)
      .set({ resultado: validada.estado, problemas: validada.problemas, unidadId: enlace?.unidadId ?? null, movimientoId: enlace?.movimientoId ?? null })
      .where(eq(cargaInicialFila.id, filaId));
  }
}

async function crearProductosQueFaltan(tx: Transaccion, filas: readonly { readonly validada: FilaValidada; readonly categoriaId: string }[]): Promise<{ readonly ids: Map<string, string>; readonly creados: number }> {
  const skus = [...new Set(filas.flatMap(({ validada }) => (validada.datos === null ? [] : [validada.datos.sku])))];
  const existentes = skus.length === 0 ? [] : await tx.select({ id: producto.id, sku: producto.sku }).from(producto).where(inArray(producto.sku, skus));
  const ids = new Map(existentes.map((fila) => [fila.sku, fila.id]));
  const porCrear = new Map<string, { sku: string; nombre: string; categoriaId: string; atributos: Record<string, string>; precioCentavos: number }>();
  for (const { validada, categoriaId } of filas) {
    const datos = validada.datos;
    if (datos === null || ids.has(datos.sku) || porCrear.has(datos.sku)) {
      continue;
    }
    if (datos.precioCentavos === null) {
      throw new Error(`El producto nuevo ${datos.sku} no trae precio`);
    }
    porCrear.set(datos.sku, { sku: datos.sku, nombre: datos.nombre, categoriaId, atributos: { ...datos.campos }, precioCentavos: datos.precioCentavos });
  }
  if (porCrear.size > 0) {
    const creados = await tx.insert(producto).values([...porCrear.values()]).returning({ id: producto.id, sku: producto.sku });
    for (const creado of creados) {
      ids.set(creado.sku, creado.id);
    }
  }
  return { ids, creados: porCrear.size };
}

/** Cargas · Confirmar una carga: volver a revisarla y guardar todo el lote en una sola transacción, una única vez */
export async function aplicarCarga(ejecutor: Ejecutor, datos: DatosParaAplicar): Promise<{ readonly ok: true; readonly resumen: ResumenAplicado } | Rechazo> {
  return ejecutor.transaction(async (tx) => {
    const [carga] = await tx.select({ estado: cargaInicial.estado }).from(cargaInicial).where(eq(cargaInicial.id, datos.cargaId)).for("update");
    if (carga === undefined) {
      return rechazo("no_encontrado");
    }
    if (carga.estado === "aplicada") {
      return rechazo("ya_aplicada");
    }
    if (carga.estado !== "borrador") {
      return rechazo("transicion_no_permitida");
    }
    const filas = await tx.select().from(cargaInicialFila).where(eq(cargaInicialFila.cargaId, datos.cargaId)).orderBy(cargaInicialFila.hoja, cargaInicialFila.numero);
    const revisadas = await revisarFilas(tx, filas, datos);
    const antes = new Set(filas.filter((fila) => entra(fila.resultado)).map((fila) => fila.id));
    const ahora = new Set(filas.filter((fila) => entra(revisadas.get(fila.id)?.estado ?? "error")).map((fila) => fila.id));
    if (antes.size !== ahora.size || [...antes].some((id) => !ahora.has(id))) {
      await guardarResultados(tx, revisadas, new Map());
      return rechazo("la_revision_cambio");
    }

    const codigosDeCategoria = [...new Set(Object.values(datos.hojas).map((hoja) => hoja.categoriaCodigo))];
    const categorias = await tx.select({ id: categoria.id, codigo: categoria.codigo }).from(categoria).where(inArray(categoria.codigo, codigosDeCategoria));
    const categoriaPorCodigo = new Map(categorias.map((fila) => [fila.codigo, fila.id]));
    const aGuardar = filas.flatMap((fila) => {
      const validada = revisadas.get(fila.id);
      const categoriaCodigo = datos.hojas[fila.hoja]?.categoriaCodigo;
      const categoriaId = categoriaCodigo === undefined ? undefined : categoriaPorCodigo.get(categoriaCodigo);
      if (validada?.datos == null) {
        return [];
      }
      if (categoriaId === undefined) {
        throw new Error(`La categoría de la hoja «${fila.hoja}» no existe`);
      }
      return [{ fila, validada, categoriaId }];
    });

    const codigosDeSucursal = [...new Set(aGuardar.flatMap(({ validada }) => (validada.datos === null ? [] : [validada.datos.sucursal])))];
    const sucursales = codigosDeSucursal.length === 0 ? [] : await tx.select({ id: sucursal.id, codigo: sucursal.codigo }).from(sucursal).where(inArray(sucursal.codigo, codigosDeSucursal));
    const sucursalPorCodigo = new Map(sucursales.map((fila) => [fila.codigo, fila.id]));
    const { ids: productoPorSku, creados } = await crearProductosQueFaltan(tx, aGuardar);

    const entradas: EntradaDeCarga[] = aGuardar.map(({ fila, validada }) => {
      const datosDeFila = validada.datos;
      const productoId = datosDeFila === null ? undefined : productoPorSku.get(datosDeFila.sku);
      const sucursalId = datosDeFila === null ? undefined : sucursalPorCodigo.get(datosDeFila.sucursal);
      if (datosDeFila === null || productoId === undefined || sucursalId === undefined) {
        throw new Error(`La fila ${String(fila.numero)} de «${fila.hoja}» apunta a un producto o una sucursal que no existe`);
      }
      return {
        clave: fila.id,
        productoId,
        sucursalId,
        tipo: datos.hojas[fila.hoja]?.reglas.rastreo === "por_unidad" ? "unidad" : "cantidad",
        identificador: datosDeFila.identificador,
        condicion: datosDeFila.condicion,
        grado: datosDeFila.grado,
        cantidad: datosDeFila.cantidad,
        costoCentavos: datosDeFila.costoCentavos,
      };
    });
    const registros = await registrarEntradasDeCarga(tx, datos.cargaId, entradas, datos.usuarioId);
    await guardarResultados(tx, revisadas, registros);

    const resumen: ResumenAplicado = {
      entran: entradas.length,
      noEntran: resumirCarga([...revisadas.values()]).noEntran,
      productosCreados: creados,
      equipos: entradas.filter((entrada) => entrada.tipo === "unidad").length,
      porCantidad: entradas.filter((entrada) => entrada.tipo === "cantidad").length,
    };
    const cambio = await cambiarEstadoDeCarga(tx, { id: datos.cargaId, a: "aplicada", usuarioId: datos.usuarioId, resumen });
    if (!cambio.ok) {
      throw new Error(`No se pudo marcar la carga como aplicada: ${cambio.motivo}`);
    }
    return { ok: true, resumen } as const;
  });
}
