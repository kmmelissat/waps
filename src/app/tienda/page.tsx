import Link from "next/link";
import { escaparateVacio, type EscaparateDelComercio } from "@/config/escaparate";
import {
  categoriasDeLaTienda,
  destacadosDeLaTienda,
  escaparateDeLaTienda,
  portadaDeLaTienda,
  sucursalesDeLaTienda,
  vitrinasDeLaTienda,
} from "@/servidor/acciones/tienda";
import { buttonVariants } from "../_componentes/ui/button";
import { BuscadorDeLaTienda, BusquedasSugeridas } from "../_componentes/tienda/buscador-de-la-tienda";
import { BannerDePromociones, BeneficiosDeLaTienda, GarantiaYPagos, SucursalesDeLaTienda } from "../_componentes/tienda/escaparate";
import { ProductoDibujado } from "../_componentes/tienda/producto-dibujado";
import { FotoDelProducto, TarjetaDeProducto } from "../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

const enlaceDeTexto =
  "inline-flex min-h-11 items-center text-[19px] text-(--marca-enlace) after:ml-1.5 after:text-[1.15em] after:leading-none after:content-['›'] hover:underline lg:text-[21px]";
const tituloDeSeccion = "text-[28px] leading-[1.15] font-bold tracking-[-0.025em] lg:text-[48px] lg:leading-[1.08]";

export default async function InicioDeLaTienda() {
  const [portada, categorias, destacados, sucursales, escaparate, vitrinas] = await Promise.all([
    portadaDeLaTienda({}),
    categoriasDeLaTienda({}),
    destacadosDeLaTienda({}),
    sucursalesDeLaTienda({}),
    escaparateDeLaTienda({}),
    vitrinasDeLaTienda({}),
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
  const vacio: EscaparateDelComercio = escaparateVacio();
  const bloques = escaparate.ok ? escaparate.datos : vacio;
  const filas = vitrinas.ok ? vitrinas.datos : [];
  const [primero, segundo] = destacados.datos;
  const franja = [
    ...bloques.beneficios.slice(0, 3),
    ...(listaDeSucursales.length === 0
      ? []
      : [{ titulo: listaDeSucursales.length === 1 ? "1 sucursal" : `${listaDeSucursales.length} sucursales`, texto: "Recoge hoy donde te quede cerca." }]),
  ];
  return (
    <div className="grid gap-20 lg:gap-32">
      <section className="overflow-hidden text-center">
        <h1 className="mx-auto max-w-[14ch] text-[40px] leading-[1.08] font-bold tracking-[-0.03em] lg:text-[80px] lg:leading-[1.04]">{portada.datos.titulo}</h1>
        <p className="mx-auto mt-4 max-w-[30ch] text-[19px] leading-[1.35] text-muted-foreground lg:mt-5 lg:text-[28px]">{portada.datos.subtitulo}</p>
        <div className="mx-auto mt-7 grid max-w-xl gap-3">
          <BuscadorDeLaTienda grande />
          <BusquedasSugeridas sugeridas={bloques.busquedasSugeridas} />
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-x-7">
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

      <div className="-mt-8 grid gap-3 lg:-mt-16">
        <BeneficiosDeLaTienda beneficios={franja} />
        <BannerDePromociones promociones={bloques.promociones} />
      </div>

      <section aria-labelledby="titulo-categorias" className="-mx-4 min-w-0 lg:mx-0">
        <h2 id="titulo-categorias" className={`px-4 lg:px-0 ${tituloDeSeccion}`}>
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
          <h2 id="titulo-hoy" className={tituloDeSeccion}>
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

      {filas.length === 0 ? null : (
        <div className="grid gap-14 lg:gap-20">
          {filas.map((fila) => (
            <section key={fila.categoria.codigo} aria-label={fila.categoria.nombre} className="-mx-4 min-w-0 lg:mx-0">
              <div className="flex items-baseline justify-between gap-4 px-4 lg:px-0">
                <h2 className="text-[24px] leading-[1.15] font-bold tracking-[-0.025em] lg:text-[32px]">{fila.categoria.nombre}</h2>
                <Link
                  href={`/tienda/categoria/${fila.categoria.codigo}`}
                  className="inline-flex min-h-11 shrink-0 items-center text-[17px] text-(--marca-enlace) after:ml-1 after:content-['›'] hover:underline"
                >
                  Ver todo{fila.total > fila.productos.length ? ` (${fila.total})` : ""}
                </Link>
              </div>
              <ul className="mt-3 flex snap-x snap-proximity gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mt-4 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
                {fila.productos.map((producto) => (
                  <li key={producto.id} className="w-[200px] shrink-0 snap-start lg:w-auto">
                    <TarjetaDeProducto producto={producto} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <SucursalesDeLaTienda sucursales={listaDeSucursales} titulo="Recógelo hoy, en la sucursal que te quede cerca." />
      <GarantiaYPagos garantia={bloques.garantia} pagos={bloques.pagos} />
    </div>
  );
}
