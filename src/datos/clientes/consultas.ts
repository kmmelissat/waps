import { desc, eq, inArray } from "drizzle-orm";
import { cantidad, centavos } from "@/dominio/dinero";
import type { PedidoParaClientes } from "@/dominio/clientes";
import { totalDelPedido } from "@/dominio/pedidos";
import type { Ejecutor } from "../cliente";
import { pedido, pedidoLinea, producto, sucursal } from "../esquema";
import { vencerPedidosSegunPlazoDelComercio } from "../pedidos/vencer-sin-pagar";

export type AlcanceDeClientes = readonly string[] | "todas";

export interface FiltroDePedidosDeClientes {
  readonly alcance: AlcanceDeClientes;
  readonly ahora: Date;
}

/** Clientes · Leer los pedidos de mis sucursales con lo que hace falta para armar a los clientes */
export async function pedidosParaClientes(ejecutor: Ejecutor, filtro: FiltroDePedidosDeClientes): Promise<PedidoParaClientes[]> {
  if (filtro.alcance !== "todas" && filtro.alcance.length === 0) {
    return [];
  }
  await vencerPedidosSegunPlazoDelComercio(ejecutor, filtro.ahora);
  const pedidos = await ejecutor
    .select({
      id: pedido.id,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: sucursal.nombre,
      clienteNombre: pedido.clienteNombre,
      clienteTelefono: pedido.clienteTelefono,
      estado: pedido.estado,
      creadoEn: pedido.creadoEn,
    })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(filtro.alcance === "todas" ? undefined : inArray(pedido.sucursalId, [...filtro.alcance]))
    .orderBy(desc(pedido.creadoEn));
  if (pedidos.length === 0) {
    return [];
  }
  const lineas = await ejecutor
    .select({ pedidoId: pedidoLinea.pedidoId, nombre: producto.nombre, precio: pedidoLinea.precioCentavos, cantidad: pedidoLinea.cantidad })
    .from(pedidoLinea)
    .innerJoin(producto, eq(producto.id, pedidoLinea.productoId))
    .where(
      inArray(
        pedidoLinea.pedidoId,
        pedidos.map((fila) => fila.id),
      ),
    );
  const lineasPorPedido = new Map<string, typeof lineas>();
  for (const linea of lineas) {
    lineasPorPedido.set(linea.pedidoId, [...(lineasPorPedido.get(linea.pedidoId) ?? []), linea]);
  }
  return pedidos.map((fila) => {
    const suyas = lineasPorPedido.get(fila.id) ?? [];
    const porNombre = new Map<string, { cantidad: number; importe: number }>();
    for (const linea of suyas) {
      const acumulado = porNombre.get(linea.nombre) ?? { cantidad: 0, importe: 0 };
      porNombre.set(linea.nombre, { cantidad: acumulado.cantidad + linea.cantidad, importe: acumulado.importe + linea.precio * linea.cantidad });
    }
    return {
      ...fila,
      total: totalDelPedido(suyas.map((linea) => ({ precioUnitario: centavos(linea.precio), cantidad: cantidad(linea.cantidad) }))),
      productos: [...porNombre.entries()]
        .sort(([nombreA, a], [nombreB, b]) => b.importe - a.importe || nombreA.localeCompare(nombreB, "es"))
        .map(([nombre, { cantidad: unidades }]) => ({ nombre, cantidad: unidades })),
    };
  });
}
