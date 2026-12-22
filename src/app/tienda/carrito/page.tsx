import { CarritoCliente } from "../../_componentes/tienda/carrito/carrito-cliente";

export default function CarritoDeLaTienda() {
  return (
    <section>
      <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[44px]">Carrito</h1>
      <CarritoCliente />
    </section>
  );
}
