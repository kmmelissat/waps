import { paleta } from "../_componentes/paleta";

export default function CargandoCompras() {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`} role="status" aria-busy="true" aria-label="Cargando órdenes de compra">
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-8 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
