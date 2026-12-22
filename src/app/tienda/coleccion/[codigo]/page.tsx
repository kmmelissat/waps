import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { coleccionDeLaTienda } from "@/servidor/acciones/tienda";
import { TarjetaDeProducto } from "../../../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

export default async function ColeccionDeLaTienda({ params }: { readonly params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const coleccion = await coleccionDeLaTienda({ codigo });
  if (!coleccion.ok) {
    notFound();
  }
  return (
    <section>
      <Link href="/tienda" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronLeft aria-hidden="true" className="size-4" />
        Inicio
      </Link>
      <h1 className="mt-2 text-[32px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[44px]">{coleccion.datos.titulo}</h1>
      {coleccion.datos.productos.length === 0 ? (
        <p className="mt-8 text-[17px] text-muted-foreground">Por ahora no hay productos aquí.</p>
      ) : (
        <ul aria-label={coleccion.datos.titulo} className="mt-6 grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 lg:mt-8 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">
          {coleccion.datos.productos.map((producto) => (
            <li key={producto.id}>
              <TarjetaDeProducto producto={producto} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
