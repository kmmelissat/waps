import { ChevronDown, X } from "lucide-react";
import Link from "next/link";
import type { FiltrosDelMercado, OrdenDelMercado } from "@/dominio/mercado";
import { mercadoDeLaTienda } from "@/servidor/acciones/tienda";
import { alternar, cantidadDeFiltros, enlaceDelMercado, sinFiltros } from "../../_componentes/tienda/enlace-del-mercado";
import { PanelDeFiltros } from "../../_componentes/tienda/filtros-del-mercado";
import { TarjetaDelMercado } from "../../_componentes/tienda/tarjeta-de-producto";
import { buttonVariants } from "../../_componentes/ui/button";

export const dynamic = "force-dynamic";

const ordenes: readonly { readonly valor: OrdenDelMercado; readonly etiqueta: string }[] = [
  { valor: "nombre", etiqueta: "Nombre" },
  { valor: "precio-asc", etiqueta: "Menor precio" },
  { valor: "precio-desc", etiqueta: "Mayor precio" },
];

function Orden({ filtros }: { readonly filtros: FiltrosDelMercado }) {
  const actual = ordenes.find((orden) => orden.valor === filtros.orden) ?? ordenes[0];
  return (
    <details key={filtros.orden} className="relative">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-full bg-(--tienda-lienzo) px-4 text-[14px] transition-colors duration-150 hover:bg-(--tienda-marca-suave) lg:min-h-10 [&::-webkit-details-marker]:hidden">
        Ordenar: <span className="font-semibold">{actual?.etiqueta}</span>
        <ChevronDown aria-hidden="true" className="size-4" />
      </summary>
      <ul className="absolute right-0 z-20 mt-1 w-48 rounded-2xl bg-background p-1.5 shadow-[0_8px_30px_rgb(0_0_0/0.16)] ring-1 ring-foreground/10">
        {ordenes.map((opcion) => (
          <li key={opcion.valor}>
            <Link
              href={enlaceDelMercado(filtros, { orden: opcion.valor })}
              scroll={false}
              aria-current={opcion.valor === filtros.orden ? "true" : undefined}
              className="flex min-h-11 items-center rounded-xl px-3 text-[15px] hover:bg-muted aria-[current=true]:font-semibold"
            >
              {opcion.etiqueta}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

function FiltrosActivos({ filtros, nombresDeCategoria }: { readonly filtros: FiltrosDelMercado; readonly nombresDeCategoria: ReadonlyMap<string, string> }) {
  const quitar: { readonly clave: string; readonly texto: string; readonly href: string }[] = [
    ...filtros.marcas.map((marca) => ({ clave: `m-${marca}`, texto: marca, href: enlaceDelMercado(filtros, { marcas: alternar(filtros.marcas, marca) }) })),
    ...filtros.categorias.map((categoria) => ({ clave: `c-${categoria}`, texto: nombresDeCategoria.get(categoria) ?? categoria, href: enlaceDelMercado(filtros, { categorias: alternar(filtros.categorias, categoria) }) })),
    ...filtros.capacidades.map((capacidad) => ({ clave: `k-${capacidad}`, texto: capacidad, href: enlaceDelMercado(filtros, { capacidades: alternar(filtros.capacidades, capacidad) }) })),
    ...(filtros.condicion === null ? [] : [{ clave: "cond", texto: filtros.condicion === "nuevo" ? "Brand new" : "Like new", href: enlaceDelMercado(filtros, { condicion: null }) }]),
    ...(filtros.oferta ? [{ clave: "oferta", texto: "En oferta", href: enlaceDelMercado(filtros, { oferta: false }) }] : []),
    ...(filtros.credito ? [{ clave: "credito", texto: "Con crédito", href: enlaceDelMercado(filtros, { credito: false }) }] : []),
    ...(filtros.soloHoy ? [{ clave: "hoy", texto: "Disponible hoy", href: enlaceDelMercado(filtros, { soloHoy: false }) }] : []),
    ...(filtros.precioMinCentavos === null && filtros.precioMaxCentavos === null
      ? []
      : [
          {
            clave: "precio",
            texto: `$${(filtros.precioMinCentavos ?? 0) / 100}${filtros.precioMaxCentavos === null ? "+" : ` – $${filtros.precioMaxCentavos / 100}`}`,
            href: enlaceDelMercado(filtros, { precioMinCentavos: null, precioMaxCentavos: null }),
          },
        ]),
  ];
  if (quitar.length === 0) return null;
  return (
    <ul aria-label="Filtros activos" className="mt-3 flex flex-wrap gap-2">
      {quitar.map((filtro) => (
        <li key={filtro.clave}>
          <Link href={filtro.href} scroll={false} aria-label={`Quitar ${filtro.texto}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-(--tienda-marca-suave) px-4 text-[13px] font-semibold text-(--tienda-marca-hondo) transition-colors duration-150 hover:bg-(--tienda-marca-media) lg:min-h-9">
            {filtro.texto}
            <X aria-hidden="true" className="size-3.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function MercadoDeLaTienda({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const resultado = await mercadoDeLaTienda({ consulta: Object.fromEntries(Object.entries(consulta).flatMap(([clave, valor]) => (valor === undefined ? [] : [[clave, valor]]))) });
  if (!resultado.ok) {
    return (
      <section className="py-16 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">No pudimos cargar los productos</h1>
        <Link href="/tienda/productos" className={`${buttonVariants({ size: "lg" })} mt-6`}>
          Reintentar
        </Link>
      </section>
    );
  }
  const { filtros, facetas, productos, total, cuotas } = resultado.datos;
  const nombresDeCategoria = new Map(facetas.categorias.map((categoria) => [categoria.valor, categoria.nombre]));
  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[44px]">Todos los productos</h1>
        <form action="/tienda/productos" role="search" className="flex w-full gap-2 lg:w-96">
          {filtros.categorias.map((categoria) => (
            <input key={categoria} type="hidden" name="cat" value={categoria} />
          ))}
          {filtros.marcas.map((marca) => (
            <input key={marca} type="hidden" name="marca" value={marca} />
          ))}
          {filtros.capacidades.map((capacidad) => (
            <input key={capacidad} type="hidden" name="cap" value={capacidad} />
          ))}
          {filtros.condicion === null ? null : <input type="hidden" name="cond" value={filtros.condicion} />}
          {filtros.credito ? <input type="hidden" name="credito" value="1" /> : null}
          {filtros.oferta ? <input type="hidden" name="oferta" value="1" /> : null}
          {filtros.soloHoy ? <input type="hidden" name="hoy" value="1" /> : null}
          {filtros.precioMinCentavos === null ? null : <input type="hidden" name="min" value={filtros.precioMinCentavos / 100} />}
          {filtros.precioMaxCentavos === null ? null : <input type="hidden" name="max" value={filtros.precioMaxCentavos / 100} />}
          {filtros.orden === "nombre" ? null : <input type="hidden" name="orden" value={filtros.orden} />}
          <input
            type="search"
            name="q"
            defaultValue={filtros.texto}
            maxLength={80}
            placeholder="Buscar modelo, marca o categoría"
            aria-label="Buscar productos"
            className="min-h-11 min-w-0 flex-1 rounded-full bg-(--tienda-lienzo) px-5 text-[15px] outline-none transition-[background-color,box-shadow] duration-200 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-(--tienda-marca)"
          />
          <button type="submit" className={buttonVariants({ size: "default", className: "px-6 font-semibold" })}>
            Buscar
          </button>
        </form>
      </div>

      <div className="mt-5 grid gap-5 lg:mt-7 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10">
        <PanelDeFiltros filtros={filtros} facetas={facetas} hayCredito={cuotas !== null} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-[14px] text-muted-foreground">
              {productos.length === total ? `${total} productos` : `${productos.length} de ${total} productos`}
              {cuotas === null ? "" : ` · Crédito hasta ${cuotas} cuotas`}
            </p>
            <Orden filtros={filtros} />
          </div>
          <FiltrosActivos filtros={filtros} nombresDeCategoria={nombresDeCategoria} />

          {productos.length === 0 ? (
            <div className="mt-10">
              <p className="text-[21px] font-semibold tracking-[-0.02em]">No hay productos con esos filtros</p>
              <p className="mt-1 text-[17px] text-muted-foreground">Quita alguno o prueba con otra búsqueda.</p>
              <Link href={enlaceDelMercado(sinFiltros(filtros), {})} className={`${buttonVariants({ size: "lg", variant: "secondary" })} mt-5`}>
                Quitar filtros{cantidadDeFiltros(filtros) === 0 ? "" : ` (${cantidadDeFiltros(filtros)})`}
              </Link>
            </div>
          ) : (
            <ul aria-label="Productos" className="mt-5 grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 lg:gap-x-5 lg:gap-y-10 xl:grid-cols-4">
              {productos.map((producto) => (
                <li key={producto.id}>
                  <TarjetaDelMercado producto={producto} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
