import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { categoriasDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../../_componentes/ui/button";
import { IconoDeCategoria } from "../../_componentes/panel/piezas";

export const dynamic = "force-dynamic";

export default async function CategoriasDeLaTienda() {
  const categorias = await categoriasDeLaTienda({});
  return (
    <section>
      <h1 className="text-4xl font-semibold tracking-tight">Categorías</h1>
      <p className="mt-2 text-muted-foreground">Elige una para ver lo que hay.</p>
      {!categorias.ok ? (
        <div className="mt-10 rounded-xl border border-border p-8 text-center">
          <p className="font-semibold">No pudimos cargar las categorías</p>
          <Link href="/tienda/categorias" className={`${buttonVariants({ size: "lg" })} mt-4`}>
            Reintentar
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {categorias.datos.map((categoria) => (
            <li key={categoria.codigo}>
              <Link
                href={`/tienda/categoria/${categoria.codigo}`}
                className="flex min-h-20 items-center gap-4 rounded-xl border border-border px-5 py-4 transition-colors duration-300 hover:bg-muted/60"
              >
                <IconoDeCategoria icono={categoria.icono ?? undefined} tamano="lg" />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-base font-semibold">{categoria.nombre}</b>
                  <span className="text-sm text-muted-foreground">
                    {categoria.productos === 1 ? "1 producto" : `${categoria.productos} productos`}
                  </span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
