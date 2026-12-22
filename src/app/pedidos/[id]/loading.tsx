import { paleta } from "../../_componentes/paleta";

export default function CargandoElPedido() {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`} role="status" aria-busy="true" aria-label="Cargando el pedido">
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div className="h-11 w-28 animate-pulse rounded-full bg-black/10" />
        <div className="mt-4 h-10 w-56 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-7 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <div className="h-64 animate-pulse rounded-xl bg-white" />
          <div className="h-64 animate-pulse rounded-xl bg-white" />
        </div>
      </div>
    </div>
  );
}
