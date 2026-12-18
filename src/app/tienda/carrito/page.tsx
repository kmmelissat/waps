import { CarritoCliente } from "../../_componentes/tienda/carrito/carrito-cliente";

export default function CarritoDeLaTienda() {
  return (
    <section>
      <h1 className="text-4xl font-semibold tracking-tight">Carrito</h1>
      <CarritoCliente />
    </section>
  );
}
