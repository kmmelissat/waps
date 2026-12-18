"use client";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";

export function SelectorDeSucursal({
  sucursales,
  elegida,
  estado,
  busqueda,
}: {
  readonly sucursales: readonly { readonly id: string; readonly nombre: string }[];
  readonly elegida: string;
  readonly estado: string;
  readonly busqueda: string;
}) {
  const router = useRouter();
  return (
    <label className="relative block">
      <span className="sr-only">Sucursal</span>
      <select
        value={elegida}
        onChange={(evento) => {
          const parametros = new URLSearchParams();
          if (estado !== "todos") parametros.set("estado", estado);
          if (evento.target.value !== "") parametros.set("sucursal", evento.target.value);
          if (busqueda !== "") parametros.set("q", busqueda);
          const texto = parametros.toString();
          router.push(texto === "" ? "/pedidos" : `/pedidos?${texto}`);
        }}
        className="h-12 w-full min-w-52 appearance-none rounded-xl border border-border bg-white pr-11 pl-5 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="">Todas las sucursales</option>
        {sucursales.map((sucursal) => (
          <option key={sucursal.id} value={sucursal.id}>
            {sucursal.nombre}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground" />
    </label>
  );
}
