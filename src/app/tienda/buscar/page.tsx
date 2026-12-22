import Link from "next/link";
import { buscarEnLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../../_componentes/ui/button";
import { BuscadorDeLaTienda } from "../../_componentes/tienda/buscador-de-la-tienda";
import { TarjetaDeProducto } from "../../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

export default async function BusquedaDeLaTienda({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const texto = typeof consulta.q === "string" ? consulta.q.trim().slice(0, 80) : "";
  const resultado = texto === "" ? null : await buscarEnLaTienda({ texto });
  return (
    <section>
      <h1 className="text-[40px] leading-[1.08] font-bold tracking-[-0.03em] lg:text-[64px]">Buscar.</h1>
      <div className="mt-5 max-w-xl">
        <BuscadorDeLaTienda valor={texto} grande enfocar={texto === ""} />
      </div>
      {resultado === null ? (
        <p className="mt-8 text-[19px] text-muted-foreground">Escribe un producto, un modelo o una categoría.</p>
      ) : !resultado.ok ? (
        <div className="mt-10">
          <p className="text-[19px] font-semibold">No pudimos buscar ahora</p>
          <Link href={`/tienda/buscar?q=${encodeURIComponent(texto)}`} className={`${buttonVariants({ size: "lg" })} mt-4`}>
            Reintentar
          </Link>
        </div>
      ) : resultado.datos.productos.length === 0 ? (
        <div className="mt-10">
          <p className="text-[21px] font-semibold tracking-[-0.02em]">No encontramos «{texto}»</p>
          <p className="mt-1 text-[17px] text-muted-foreground">Prueba con otra palabra o mira las categorías.</p>
          <Link href="/tienda/categorias" className={`${buttonVariants({ size: "lg", variant: "secondary" })} mt-5`}>
            Ver categorías
          </Link>
        </div>
      ) : (
        <>
          <p role="status" className="mt-8 text-[19px] text-muted-foreground">
            {resultado.datos.productos.length === 1 ? "1 resultado" : `${resultado.datos.productos.length} resultados`} para «{texto}»
          </p>
          <ul aria-label="Resultados" className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {resultado.datos.productos.map((producto) => (
              <li key={producto.id}>
                <TarjetaDeProducto producto={producto} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
