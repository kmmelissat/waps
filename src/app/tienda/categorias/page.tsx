import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { categoriasDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../../_componentes/ui/button";
import { ProductoDibujado } from "../../_componentes/tienda/producto-dibujado";

export const dynamic = "force-dynamic";

export default async function CategoriasDeLaTienda() {
  const categorias = await categoriasDeLaTienda({});
  return (
    <section>
      <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[44px]">Categorías</h1>
      <p className="mt-2 text-[16px] leading-[1.35] text-muted-foreground lg:text-[18px]">Elige una para ver lo que hay.</p>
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
                className="flex min-h-24 items-center gap-4 rounded-[22px] bg-(--tienda-lienzo) px-5 py-4 transition-[background-color,transform] duration-200 hover:bg-(--tienda-marca-suave) active:scale-[0.985]"
              >
                <span className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white">
                  {categoria.foto === null ? (
                    <ProductoDibujado icono={categoria.icono} />
                  ) : (
                    <Image src={categoria.foto} alt="" fill sizes="64px" className="object-cover" />
                  )}
                </span>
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
