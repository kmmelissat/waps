import Link from "next/link";
import { categoriasDeLaTienda, destacadosDeLaTienda, escaparateDeLaTienda, portadaDeLaTienda, sucursalesDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../_componentes/ui/button";
import { BannerDePromociones, BeneficiosDeLaTienda, GarantiaYPagos, SucursalesDeLaTienda } from "../_componentes/tienda/escaparate";
import { ProductoDibujado } from "../_componentes/tienda/producto-dibujado";
import { FotoDelProducto, TarjetaDeProducto } from "../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

const enlaceDeTexto =
  "inline-flex min-h-11 items-center text-[19px] text-(--marca-enlace) after:ml-1.5 after:text-[1.15em] after:leading-none after:content-['›'] hover:underline lg:text-[21px]";

export default async function InicioDeLaTienda() {
  const [portada, categorias, destacados, sucursales, escaparate] = await Promise.all([
    portadaDeLaTienda({}),
    categoriasDeLaTienda({}),
    destacadosDeLaTienda({}),
    sucursalesDeLaTienda({}),
    escaparateDeLaTienda({}),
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
  const listaDeSucursales = sucursales.ok ? sucursales.datos : [];
  const bloques = escaparate.ok ? escaparate.datos : { promociones: [], beneficios: [], redes: [] };
  const [primero, segundo] = destacados.datos;
  return (
    <div className="grid gap-20 lg:gap-32">
      <section className="overflow-hidden text-center">
        <h1 className="mx-auto max-w-[14ch] text-[40px] leading-[1.08] font-bold tracking-[-0.03em] lg:text-[80px] lg:leading-[1.04]">{portada.datos.titulo}</h1>
        <p className="mx-auto mt-4 max-w-[30ch] text-[19px] leading-[1.35] text-muted-foreground lg:mt-5 lg:text-[28px]">{portada.datos.subtitulo}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-7">
          <Link href="/tienda/categorias" className={enlaceDeTexto}>
            Ver categorías
          </Link>
          {listaDeSucursales.length === 0 ? null : (
            <Link href="/tienda#sucursales" className={enlaceDeTexto}>
              Ver sucursales
            </Link>
          )}
        </div>
        {primero === undefined ? null : (
          <div aria-hidden="true" className="relative mx-auto mt-6 h-[250px] max-w-xl lg:mt-10 lg:h-[420px]">
            <div className="absolute bottom-0 left-1/2 w-[200px] -translate-x-[calc(50%+66px)] -rotate-[5deg] lg:w-[380px] lg:-translate-x-[calc(50%+150px)]">
              <FotoDelProducto nombre="" icono={primero.icono} foto={primero.foto} sobreTile />
            </div>
            <div className="absolute bottom-0 left-1/2 w-[200px] translate-x-[calc(-50%+66px)] rotate-[4deg] lg:w-[380px] lg:translate-x-[calc(-50%+150px)]">
              <FotoDelProducto nombre="" icono={(segundo ?? primero).icono} foto={(segundo ?? primero).foto} sobreTile />
            </div>
          </div>
        )}
      </section>

      <BannerDePromociones promociones={bloques.promociones} />

      <section aria-labelledby="titulo-categorias" className="-mx-4 min-w-0 lg:mx-0">
        <h2 id="titulo-categorias" className="px-4 text-[28px] leading-[1.15] font-bold tracking-[-0.025em] lg:px-0 lg:text-[48px] lg:leading-[1.08]">
          Explora por categoría.
        </h2>
        <ul aria-label="Categorías" className="mt-7 flex snap-x snap-proximity gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mt-10 lg:px-0 [&::-webkit-scrollbar]:hidden">
          {categorias.datos.map((categoria) => (
            <li key={categoria.codigo} className="w-[132px] shrink-0 snap-start lg:w-auto lg:flex-1 lg:basis-36">
              <Link
                href={`/tienda/categoria/${categoria.codigo}`}
                className="flex h-full min-h-40 flex-col items-center justify-between gap-3 rounded-[22px] bg-muted px-2.5 pt-5 pb-4 text-center text-sm font-semibold transition-[background-color,transform] duration-200 hover:bg-relleno active:scale-[0.97] lg:min-h-48"
              >
                <span className="flex h-16 w-full items-center justify-center">
                  <ProductoDibujado icono={categoria.icono} />
                </span>
                {categoria.nombre}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {destacados.datos.length === 0 ? null : (
        <section aria-labelledby="titulo-hoy">
          <h2 id="titulo-hoy" className="text-[28px] leading-[1.15] font-bold tracking-[-0.025em] lg:text-[48px] lg:leading-[1.08]">
            Disponible hoy
          </h2>
          <ul aria-label="Disponible hoy" className="mt-7 grid grid-cols-2 gap-3 lg:mt-10 lg:grid-cols-4">
            {destacados.datos.map((producto) => (
              <li key={producto.id}>
                <TarjetaDeProducto producto={producto} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <SucursalesDeLaTienda sucursales={listaDeSucursales} titulo="Recógelo hoy, en la sucursal que te quede cerca." />
      <BeneficiosDeLaTienda beneficios={bloques.beneficios} />
      <GarantiaYPagos garantia={bloques.garantia} pagos={bloques.pagos} />

      <section aria-label="Por qué comprar aquí" className="grid gap-8 border-t border-black/10 px-2 pt-10 md:grid-cols-3 lg:gap-12">
        {[
          ["Existencias reales", "Lo que ves es lo que hay hoy en cada sucursal."],
          ["Sin cuenta", "Compra con tu nombre y tu teléfono. Nada más."],
          ["Recoge o recibe", "Elige recoger en la sucursal o la entrega local."],
        ].map(([titulo, texto]) => (
          <div key={titulo}>
            <h3 className="text-[21px] leading-[1.2] font-semibold tracking-[-0.02em]">{titulo}</h3>
            <p className="mt-2 max-w-[34ch] text-[15px] leading-[1.4] text-muted-foreground">{texto}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
