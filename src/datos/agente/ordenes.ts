import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import {
  estadoDeOrdenCancelada,
  estadoDeOrdenPedida,
  estadoDeOrdenRecibida,
  estadosDeOrdenDeCompra,
} from "@/config/estados";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { transicionPermitida } from "@/dominio/maquina-estados";
import { puedeGestionarOrdenesDeCompra } from "@/dominio/permisos";
import type { Rol } from "@/dominio/tipos";
import type { Ejecutor, Transaccion } from "../cliente";
import { categoria, ordenDeCompra, producto, proveedor, sucursal, transicionDeEstado } from "../esquema";
import { recibirPorCantidadEn } from "../inventario/por-cantidad";
import { registrarEntradaDeUnidad } from "../inventario/por-unidad";
import { rechazo, type Rechazo } from "../inventario/resultado";
import { transaccionOReversa } from "./reversa";

export interface NuevaOrdenDeCompra {
  readonly propuestaId: string | null;
  readonly proveedorId: string;
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: number;
  readonly costoUnitarioCentavos: number;
  readonly costoEstimadoCentavos: number;
  readonly fechaEsperada: Date;
  readonly creadaPorId: string;
}

/** Compras · Registrar una orden de compra interna, sin enviarla al proveedor */
export async function crearOrdenDeCompra(ejecutor: Ejecutor, datos: NuevaOrdenDeCompra): Promise<{ readonly ok: true; readonly ordenId: string }> {
  return ejecutor.transaction(async (tx) => {
    const [fila] = await tx.insert(ordenDeCompra).values(datos).returning({ id: ordenDeCompra.id });
    if (fila === undefined) {
      throw new Error("No se pudo crear la orden de compra");
    }
    await tx.insert(transicionDeEstado).values({
      entidad: "orden_de_compra",
      entidadId: fila.id,
      de: null,
      a: estadoDeOrdenPedida,
      usuarioId: datos.creadaPorId,
    });
    return { ok: true, ordenId: fila.id } as const;
  });
}

async function marcar(tx: Transaccion, ordenId: string, de: string, a: string, usuarioId: string): Promise<void> {
  await tx
    .update(ordenDeCompra)
    .set({ estado: a, actualizadoEn: sql`now()`, ...(a === estadoDeOrdenRecibida ? { recibidaEn: sql`now()` } : {}) })
    .where(and(eq(ordenDeCompra.id, ordenId), eq(ordenDeCompra.estado, de)));
  await tx.insert(transicionDeEstado).values({ entidad: "orden_de_compra", entidadId: ordenId, de, a, usuarioId });
}

export interface RecepcionDeOrden {
  readonly ordenId: string;
  readonly persona: { readonly id: string; readonly rol: Rol };
  readonly identificadores?: readonly string[];
}

/** Compras · Recibir una orden de compra y registrar la entrada de inventario en la misma transacción */
export async function recibirOrdenDeCompra(ejecutor: Ejecutor, recepcion: RecepcionDeOrden): Promise<{ readonly ok: true } | Rechazo> {
  if (!puedeGestionarOrdenesDeCompra(recepcion.persona.rol)) {
    return rechazo("sin_permiso");
  }
  return transaccionOReversa(ejecutor, async (tx): Promise<{ readonly ok: true } | Rechazo> => {
    const [orden] = await tx.select().from(ordenDeCompra).where(eq(ordenDeCompra.id, recepcion.ordenId)).for("update");
    if (orden === undefined) {
      return rechazo("no_encontrado");
    }
    if (orden.estado === estadoDeOrdenRecibida) {
      return rechazo("ya_aplicada");
    }
    if (!transicionPermitida(estadosDeOrdenDeCompra, orden.estado, estadoDeOrdenRecibida)) {
      return rechazo("transicion_no_permitida");
    }
    const [rastreo] = await tx
      .select({ rastreo: categoria.rastreo })
      .from(producto)
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .where(eq(producto.id, orden.productoId));
    if (rastreo === undefined) {
      return rechazo("no_encontrado");
    }
    if (rastreo.rastreo === "por_cantidad") {
      const entrada = await recibirPorCantidadEn(tx, {
        productoId: orden.productoId,
        sucursalId: orden.sucursalId,
        cantidad: cantidadPositiva(orden.cantidad),
        costoUnitarioCentavos: centavosNoNegativos(orden.costoUnitarioCentavos),
        motivo: "Recepción de orden de compra",
        usuarioId: recepcion.persona.id,
      });
      if (!entrada.ok) {
        return entrada;
      }
    } else {
      const identificadores = recepcion.identificadores ?? [];
      if (identificadores.length !== orden.cantidad || new Set(identificadores).size !== identificadores.length) {
        return rechazo("linea_invalida");
      }
      for (const identificador of identificadores) {
        const entrada = await registrarEntradaDeUnidad(tx, {
          productoId: orden.productoId,
          sucursalId: orden.sucursalId,
          identificador,
          condicion: "nuevo",
          costoCentavos: centavosNoNegativos(orden.costoUnitarioCentavos),
          motivo: "Recepción de orden de compra",
          usuarioId: recepcion.persona.id,
        });
        if (!entrada.ok) {
          return entrada;
        }
      }
    }
    await marcar(tx, orden.id, orden.estado, estadoDeOrdenRecibida, recepcion.persona.id);
    return { ok: true };
  });
}

/** Compras · Cancelar una orden de compra que todavía no se recibió */
export async function cancelarOrdenDeCompra(
  ejecutor: Ejecutor,
  cancelacion: { readonly ordenId: string; readonly persona: { readonly id: string; readonly rol: Rol } },
): Promise<{ readonly ok: true } | Rechazo> {
  if (!puedeGestionarOrdenesDeCompra(cancelacion.persona.rol)) {
    return rechazo("sin_permiso");
  }
  return ejecutor.transaction(async (tx) => {
    const [orden] = await tx.select({ id: ordenDeCompra.id, estado: ordenDeCompra.estado }).from(ordenDeCompra).where(eq(ordenDeCompra.id, cancelacion.ordenId)).for("update");
    if (orden === undefined) {
      return rechazo("no_encontrado");
    }
    if (!transicionPermitida(estadosDeOrdenDeCompra, orden.estado, estadoDeOrdenCancelada)) {
      return rechazo("transicion_no_permitida");
    }
    await marcar(tx, orden.id, orden.estado, estadoDeOrdenCancelada, cancelacion.persona.id);
    return { ok: true } as const;
  });
}

export interface FilaDeOrdenDeCompra {
  readonly id: string;
  readonly estado: string;
  readonly producto: string;
  readonly sku: string;
  readonly porUnidad: boolean;
  readonly etiquetaIdentificador: string | null;
  readonly proveedor: string;
  readonly sucursal: string;
  readonly cantidad: number;
  readonly costoUnitarioCentavos: number;
  readonly costoEstimadoCentavos: number;
  readonly fechaEsperada: Date;
  readonly recibidaEn: Date | null;
}

/** Compras · Listar las órdenes de compra con producto, proveedor y sucursal, solo el dueño */
export async function listarOrdenesDeCompra(
  ejecutor: Ejecutor,
  consulta: { readonly persona: { readonly rol: Rol }; readonly limiteDeCerradas: number },
): Promise<{ readonly ok: true; readonly ordenes: FilaDeOrdenDeCompra[] } | Rechazo> {
  if (!puedeGestionarOrdenesDeCompra(consulta.persona.rol)) {
    return rechazo("sin_permiso");
  }
  const base = () =>
    ejecutor
      .select({
        id: ordenDeCompra.id,
        estado: ordenDeCompra.estado,
        producto: producto.nombre,
        sku: producto.sku,
        rastreo: categoria.rastreo,
        etiquetaIdentificador: categoria.etiquetaIdentificador,
        proveedor: proveedor.nombre,
        sucursal: sucursal.nombre,
        cantidad: ordenDeCompra.cantidad,
        costoUnitarioCentavos: ordenDeCompra.costoUnitarioCentavos,
        costoEstimadoCentavos: ordenDeCompra.costoEstimadoCentavos,
        fechaEsperada: ordenDeCompra.fechaEsperada,
        recibidaEn: ordenDeCompra.recibidaEn,
      })
      .from(ordenDeCompra)
      .innerJoin(producto, eq(producto.id, ordenDeCompra.productoId))
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .innerJoin(proveedor, eq(proveedor.id, ordenDeCompra.proveedorId))
      .innerJoin(sucursal, eq(sucursal.id, ordenDeCompra.sucursalId));
  const [abiertas, cerradas] = await Promise.all([
    base().where(eq(ordenDeCompra.estado, estadoDeOrdenPedida)).orderBy(asc(ordenDeCompra.fechaEsperada)),
    base().where(ne(ordenDeCompra.estado, estadoDeOrdenPedida)).orderBy(desc(ordenDeCompra.actualizadoEn)).limit(consulta.limiteDeCerradas),
  ]);
  const ordenes = [...abiertas, ...cerradas].map(({ rastreo, ...resto }) => ({ ...resto, porUnidad: rastreo === "por_unidad" }));
  return { ok: true, ordenes };
}

export interface CantidadEnCamino {
  readonly productoId: string;
  readonly sucursalId: string;
  readonly cantidad: number;
}

/** Compras · Ver lo que ya viene en camino por producto y sucursal */
export async function cantidadesEnCamino(ejecutor: Ejecutor): Promise<CantidadEnCamino[]> {
  return ejecutor
    .select({
      productoId: ordenDeCompra.productoId,
      sucursalId: ordenDeCompra.sucursalId,
      cantidad: sql<number>`sum(${ordenDeCompra.cantidad})::int`,
    })
    .from(ordenDeCompra)
    .where(eq(ordenDeCompra.estado, estadoDeOrdenPedida))
    .groupBy(ordenDeCompra.productoId, ordenDeCompra.sucursalId);
}

/** Compras · Sumar el costo estimado de las órdenes abiertas, para el presupuesto de compras */
export async function gastoComprometidoEnCompras(ejecutor: Ejecutor): Promise<number> {
  const [fila] = await ejecutor
    .select({ total: sql<number>`coalesce(sum(${ordenDeCompra.costoEstimadoCentavos}), 0)::int` })
    .from(ordenDeCompra)
    .where(eq(ordenDeCompra.estado, estadoDeOrdenPedida));
  return fila?.total ?? 0;
}
