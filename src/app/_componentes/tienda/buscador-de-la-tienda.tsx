import { Search } from "lucide-react";
import Link from "next/link";

export function BuscadorDeLaTienda({
  valor = "",
  compacto = false,
  enfocar = false,
  etiqueta = "Buscar productos",
}: {
  readonly valor?: string;
  readonly compacto?: boolean;
  readonly enfocar?: boolean;
  readonly etiqueta?: string;
}) {
  return (
    <form role="search" action="/tienda/buscar" method="get" className="w-full">
      <label className="relative flex w-full items-center">
        <span className="sr-only">{etiqueta}</span>
        <Search aria-hidden="true" className={`pointer-events-none absolute text-muted-foreground size-4 ${compacto ? "left-3" : "left-4"}`} />
        <input
          type="search"
          name="q"
          defaultValue={valor}
          maxLength={80}
          autoFocus={enfocar}
          enterKeyHint="search"
          placeholder="Buscar productos"
          className={`w-full rounded-full bg-(--tienda-lienzo) outline-none transition-[background-color,box-shadow] duration-200 placeholder:text-muted-foreground hover:bg-(--tienda-marca-suave)/60 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-(--tienda-marca) ${compacto ? "h-10 pr-3 pl-10 text-[15px]" : "h-12 pr-4 pl-11 text-base"}`}
        />
      </label>
    </form>
  );
}

export function BusquedasSugeridas({ sugeridas }: { readonly sugeridas: readonly string[] }) {
  if (sugeridas.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="text-sm text-muted-foreground">Lo más buscado</span>
      <ul aria-label="Lo más buscado" className="flex flex-wrap gap-2">
        {sugeridas.map((texto) => (
          <li key={texto}>
            <Link
              href={`/tienda/buscar?q=${encodeURIComponent(texto)}`}
              className="inline-flex min-h-11 items-center rounded-full bg-(--tienda-lienzo) px-4 text-sm font-medium transition-colors duration-200 outline-none hover:bg-(--tienda-marca-suave) focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {texto}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
