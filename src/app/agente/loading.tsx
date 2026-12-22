import { paleta } from "../_componentes/paleta";

export default function CargandoAgente() {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`} aria-busy="true" aria-label="Cargando propuestas">
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-7 grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      </div>
    </div>
  );
}
