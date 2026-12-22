import { paleta } from "../_componentes/paleta";

export default function CargandoReportes() {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`} role="status" aria-busy="true" aria-label="Cargando reportes">
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-7 h-40 animate-pulse rounded-xl bg-white" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
        <div className="mt-6 h-64 animate-pulse rounded-xl bg-white" />
      </div>
    </div>
  );
}
