import type { Metadata } from "next";
import { BuscarPedido } from "../../_componentes/tienda/seguimiento/buscar-pedido";

export const metadata: Metadata = { title: "Mi pedido", robots: { index: false, follow: false } };

export default function MiPedidoDeLaTienda() {
  return (
    <section>
      <h1 className="text-4xl font-semibold tracking-tight">Mi pedido</h1>
      <p className="mt-4 max-w-[52ch] text-muted-foreground">Escribe el código que te dimos al comprar y el teléfono que usaste.</p>
      <BuscarPedido />
    </section>
  );
}
