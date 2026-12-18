import Link from "next/link";
import { categoriasDeLaTienda, destacadosDeLaTienda, portadaDeLaTienda, sucursalesDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../_componentes/ui/button";
import { IconoDeCategoria } from "../_componentes/panel/piezas";
import { TarjetaDeProducto } from "../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

export default async function InicioDeLaTienda() {
  const [portada, categorias, destacados, sucursales] = await Promise.all([
    portadaDeLaTienda({}),
    categoriasDeLaTienda({}),
    destacadosDeLaTienda({}),
    sucursalesDeLaTienda({}),
  ]);
  if (!portada.ok || !categorias.ok || !destacados.ok) {
    return (
      <section className="py-16 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">No pudimos cargar la tienda</h1>
        <Link href="/tienda" className={`${buttonVariants({ size: "lg" })} mt-6`}>
          Reintentar
        </Link>
      </section>
    );
  }
  const cantidadDeSucursales = sucursales.ok ? sucursales.datos.length : 0;
  return (
    <div className="grid gap-16 lg:gap-20">
      <section>
        <h1 className="max-w-[18ch] text-4xl font-semibold tracking-tight lg:text-[56px] lg:leading-[1.05]">{portada.datos.titulo}</h1>
        <p className="mt-4 max-w-[52ch] text-lg text-muted-foreground">{portada.datos.subtitulo}</p>
        <Link href="/tienda/categorias" className={`${buttonVariants({ size: "lg" })} mt-8`}>
          Ver categorías
        </Link>
      </section>

      <section aria-labelledby="titulo-categorias">
        <h2 id="titulo-categorias" className="sr-only">
          Categorías
        </h2>
        <ul aria-label="Categorías" className="grid grid-cols-4 gap-x-3 gap-y-6 lg:grid-cols-8">
          {categorias.datos.map((categoria) => (
            <li key={categoria.codigo}>
              <Link href={`/tienda/categoria/${categoria.codigo}`} className="flex min-h-11 flex-col items-center gap-2 text-center text-xs font-semibold">
                <IconoDeCategoria icono={categoria.icono ?? undefined} tamano="lg" />
                {categoria.nombre}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {destacados.datos.length === 0 ? null : (
        <section aria-labelledby="titulo-hoy">
          <h2 id="titulo-hoy" className="text-2xl font-semibold tracking-tight">
            Disponible hoy
          </h2>
          <ul aria-label="Disponible hoy" className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {destacados.datos.map((producto) => (
              <li key={producto.id}>
                <TarjetaDeProducto producto={producto} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Por qué comprar aquí" className="grid gap-6 border-t border-black/5 pt-10 md:grid-cols-3">
        {[
          [cantidadDeSucursales > 0 ? `${cantidadDeSucursales} sucursales` : "Varias sucursales", "Elige dónde recoger lo que compras."],
          ["Existencias reales", "Lo que ves es lo que hay hoy en cada sucursal."],
          ["Sin cuenta", "Compra con tu nombre y tu teléfono. Nada más."],
        ].map(([titulo, texto]) => (
          <div key={titulo}>
            <h3 className="text-base font-semibold">{titulo}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{texto}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
