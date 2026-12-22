import { Search } from "lucide-react";
import Link from "next/link";

export function BuscadorDeLaTienda({
  valor = "",
  grande = false,
  enfocar = false,
  etiqueta = "Buscar productos",
}: {
  readonly valor?: string;
  readonly grande?: boolean;
  readonly enfocar?: boolean;
  readonly etiqueta?: string;
}) {
  return (
    <form role="search" action="/tienda/buscar" method="get" className="w-full">
      <label className="relative flex w-full items-center">
        <span className="sr-only">{etiqueta}</span>
        <Search aria-hidden="true" className={`pointer-events-none absolute left-4 text-muted-foreground ${grande ? "size-5" : "size-4"}`} />
        <input
          type="search"
          name="q"
          defaultValue={valor}
          maxLength={80}
          autoFocus={enfocar}
          enterKeyHint="search"
          placeholder="Buscar productos"
          className={`w-full rounded-full bg-muted pr-4 pl-11 text-[17px] outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring/50 ${grande ? "h-12" : "h-11"}`}
        />
      </label>
    </form>
  );
}

export function BusquedasSugeridas({ sugeridas }: { readonly sugeridas: readonly string[] }) {
  if (sugeridas.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="text-sm text-muted-foreground">Lo más buscado</span>
      <ul aria-label="Lo más buscado" className="flex flex-wrap justify-center gap-2">
        {sugeridas.map((texto) => (
          <li key={texto}>
            <Link
              href={`/tienda/buscar?q=${encodeURIComponent(texto)}`}
              className="inline-flex min-h-11 items-center rounded-full bg-muted px-4 text-sm transition-colors duration-200 hover:bg-relleno"
            >
              {texto}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
