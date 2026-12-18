import { and, eq, gte, inArray, lt, ne } from "drizzle-orm";
import { estadoDePedidoCancelado } from "@/config/estados";
import { cantidad, centavos } from "@/dominio/dinero";
import { totalDelPedido } from "@/dominio/pedidos";
import type { VentaPagada } from "@/dominio/ventas";
import type { Ejecutor } from "../cliente";
import { pedido, pedidoLinea, transicionDeEstado } from "../esquema";
import type { AlcanceDePedidos } from "./consultas";

/** Ventas · Ver los pedidos pagados, y no cancelados, de mis sucursales en un rango de fechas */
export async function ventasPagadas(
  ejecutor: Ejecutor,
  filtro: { readonly alcance: AlcanceDePedidos; readonly desde: Date; readonly hasta: Date },
): Promise<VentaPagada[]> {
  if (filtro.alcance !== "todas" && filtro.alcance.length === 0) {
    return [];
  }
  const pagos = await ejecutor
    .select({ pedidoId: pedido.id, pagadoEn: transicionDeEstado.creadoEn })
    .from(transicionDeEstado)
    .innerJoin(pedido, eq(pedido.id, transicionDeEstado.entidadId))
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
  if (pagos.length === 0) {
    return [];
  }
  const lineas = await ejecutor
    .select({ pedidoId: pedidoLinea.pedidoId, precio: pedidoLinea.precioCentavos, cantidad: pedidoLinea.cantidad })
    .from(pedidoLinea)
    .where(
      inArray(
        pedidoLinea.pedidoId,
        pagos.map((pago) => pago.pedidoId),
      ),
    );
  return pagos.map((pago) => ({
    pagadoEn: pago.pagadoEn,
    total: totalDelPedido(
      lineas.filter((linea) => linea.pedidoId === pago.pedidoId).map((linea) => ({ precioUnitario: centavos(linea.precio), cantidad: cantidad(linea.cantidad) })),
    ),
  }));
}
