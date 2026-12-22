import { paleta } from "../_componentes/paleta";

export default function CargandoPedidos() {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`} role="status" aria-busy="true" aria-label="Cargando pedidos">
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-7 flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-11 w-24 animate-pulse rounded-full bg-black/10" />
          ))}
        </div>
        <div className="mt-6 grid gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
