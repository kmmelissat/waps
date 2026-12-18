import { and, eq, lt } from "drizzle-orm";
import { estadoDePedidoSinPagar, estadoDePedidoVencido, motivoDeVencimiento } from "@/config/estados";
import type { Ejecutor } from "../cliente";
import { horasParaPagarDelComercio } from "../comercio";
import { pedido } from "../esquema";
import { cambiarEstadoDePedido } from "./cambiar-estado";

export interface DatosDeVencimiento {
  readonly horasParaPagar: number;
  readonly ahora: Date;
}

const milisegundosPorHora = 3_600_000;

/** Pedidos · Cancelar los pedidos sin pagar que pasaron su plazo y liberar su stock */
export async function vencerPedidosSinPagar(ejecutor: Ejecutor, datos: DatosDeVencimiento): Promise<number> {
  const limite = new Date(datos.ahora.getTime() - datos.horasParaPagar * milisegundosPorHora);
  const atrasados = await ejecutor
    .select({ id: pedido.id })
    .from(pedido)
    .where(and(eq(pedido.estado, estadoDePedidoSinPagar), lt(pedido.creadoEn, limite)));
  let vencidos = 0;
  for (const atrasado of atrasados) {
    const resultado = await cambiarEstadoDePedido(ejecutor, {
      id: atrasado.id,
      a: estadoDePedidoVencido,
      usuarioId: null,
      motivo: motivoDeVencimiento,
      soloSiEstaEn: estadoDePedidoSinPagar,
      soloDesde: [estadoDePedidoSinPagar],
    });
    if (resultado.ok) {
      vencidos += 1;
    }
  }
  return vencidos;
}

/** Pedidos · Vencer los pedidos sin pagar con el plazo configurado del comercio */
export async function vencerPedidosSegunPlazoDelComercio(ejecutor: Ejecutor, ahora: Date): Promise<number> {
  return vencerPedidosSinPagar(ejecutor, { horasParaPagar: await horasParaPagarDelComercio(ejecutor), ahora });
}
