import { and, eq, gte, inArray, lt, ne } from "drizzle-orm";
import { estadoDePedidoCancelado } from "@/config/estados";
import type { LineaVendida } from "@/dominio/reportes";
import type { Ejecutor } from "../cliente";
import { categoria, pedido, pedidoLinea, producto, sucursal, transicionDeEstado } from "../esquema";
import type { AlcanceDePedidos } from "./consultas";

/** Reportes · Ver las líneas de los pedidos pagados, y no cancelados, de mis sucursales en un rango de fechas */
export async function lineasVendidas(
  ejecutor: Ejecutor,
  filtro: { readonly alcance: AlcanceDePedidos; readonly desde: Date; readonly hasta: Date },
): Promise<LineaVendida[]> {
  if (filtro.alcance !== "todas" && filtro.alcance.length === 0) {
    return [];
  }
  return ejecutor
    .select({
      pedidoId: pedido.id,
      pagadoEn: transicionDeEstado.creadoEn,
      sucursalId: sucursal.id,
      sucursal: sucursal.nombre,
      categoria: categoria.nombre,
      productoId: producto.id,
      producto: producto.nombre,
      sku: producto.sku,
      cantidad: pedidoLinea.cantidad,
      precio: pedidoLinea.precioCentavos,
      costo: pedidoLinea.costoCentavos,
    })
    .from(transicionDeEstado)
    .innerJoin(pedido, eq(pedido.id, transicionDeEstado.entidadId))
    .innerJoin(pedidoLinea, eq(pedidoLinea.pedidoId, pedido.id))
    .innerJoin(producto, eq(producto.id, pedidoLinea.productoId))
    .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(
      and(
        eq(transicionDeEstado.entidad, "pedido"),
        eq(transicionDeEstado.a, "pagado"),
        gte(transicionDeEstado.creadoEn, filtro.desde),
        lt(transicionDeEstado.creadoEn, filtro.hasta),
        ne(pedido.estado, estadoDePedidoCancelado),
        filtro.alcance === "todas" ? undefined : inArray(pedido.sucursalId, [...filtro.alcance]),
      ),
    );
}
