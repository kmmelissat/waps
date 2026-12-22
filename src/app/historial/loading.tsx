import { paleta } from "../_componentes/paleta";

export default function CargandoHistorial() {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`} aria-busy="true" aria-label="Cargando historial">
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-6 h-32 animate-pulse rounded-xl bg-white" />
        <div className="mt-6 grid gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
