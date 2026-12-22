import { ArrowRight, Package } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { escaparateVacio, type EscaparateDelComercio } from "@/config/escaparate";
import {
  categoriasDeLaTienda,
  coleccionesDeLaTienda,
  escaparateDeLaTienda,
  portadaDeLaTienda,
  sucursalesDeLaTienda,
  vitrinasDeLaTienda,
} from "@/servidor/acciones/tienda";
import { iconos } from "../_componentes/panel/piezas";
import { buttonVariants } from "../_componentes/ui/button";
import { CarruselDePromociones } from "../_componentes/tienda/carrusel-de-promociones";
import { EspecialesDeLaTienda, FilaDeProductos } from "../_componentes/tienda/colecciones";
import { BeneficiosDeLaTienda, GarantiaYPagos, SucursalesDeLaTienda } from "../_componentes/tienda/escaparate";
import type { ProductoParaTarjeta } from "../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

const tituloDeSeccion = "text-[28px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[40px]";

function productosConFoto(grupos: readonly (readonly ProductoParaTarjeta[])[]): readonly ProductoParaTarjeta[] {
  const vistos = new Set<string>();
  return grupos
    .flat()
    .filter((producto) => {
      if (producto.foto === null || vistos.has(producto.id)) return false;
      vistos.add(producto.id);
      return true;
    })
    .slice(0, 6);
}

export default async function InicioDeLaTienda() {
  const [portada, categorias, sucursales, escaparate, vitrinas, colecciones] = await Promise.all([
    portadaDeLaTienda({}),
    categoriasDeLaTienda({}),
    sucursalesDeLaTienda({}),
    escaparateDeLaTienda({}),
    vitrinasDeLaTienda({}),
    coleccionesDeLaTienda({}),
  ]);
  if (!portada.ok || !categorias.ok) {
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
  const todasLasColecciones = colecciones.ok ? colecciones.datos : [];
  const especiales = todasLasColecciones.filter((coleccion) => coleccion.lugar === "especial");
  const estantes = todasLasColecciones.filter((coleccion) => coleccion.lugar === "estante");
  const destacados = productosConFoto([...estantes.map((estante) => estante.productos), ...filas.map((fila) => fila.productos)]);
  const fotoPorCategoria = new Map(
    filas.flatMap((fila) => {
      const foto = fila.productos.find((producto) => producto.foto !== null)?.foto ?? null;
      return foto === null ? [] : [[fila.categoria.codigo, foto] as const];
    }),
  );
  const franja = [
    ...bloques.beneficios.slice(0, 3),
    ...(listaDeSucursales.length === 0
      ? []
      : [{ titulo: listaDeSucursales.length === 1 ? "1 sucursal" : `${listaDeSucursales.length} sucursales`, texto: "Recoge hoy donde te quede cerca." }]),
  ];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-16 lg:gap-24">
      <div className="grid gap-6 lg:gap-8">
        {bloques.promociones.length === 0 ? (
          <section className="rounded-[28px] bg-(--tienda-marca-suave) px-6 py-14 text-center lg:rounded-[36px] lg:py-24">
            <h1 className="entrada mx-auto max-w-[14ch] text-[40px] leading-[1.05] font-bold tracking-[-0.035em] lg:text-[68px]">{portada.datos.titulo}</h1>
            <p style={{ "--retraso": "100ms" } as React.CSSProperties} className="entrada mx-auto mt-4 max-w-[34ch] text-[18px] leading-[1.4] text-foreground/70 lg:text-[22px]">
              {portada.datos.subtitulo}
            </p>
          </section>
        ) : (
          <>
            <h1 className="sr-only">{portada.datos.titulo}</h1>
            <CarruselDePromociones promociones={bloques.promociones} destacados={destacados} cuotas={bloques.credito?.cuotas} />
          </>
        )}
        <BeneficiosDeLaTienda beneficios={franja} />
      </div>

      <section aria-labelledby="titulo-categorias" className="-mx-4 min-w-0 overflow-x-clip lg:mx-0">
        <div className="flex items-end justify-between gap-4 px-4 lg:px-0">
          <h2 id="titulo-categorias" className={tituloDeSeccion}>
            Explora por categoría
          </h2>
          <Link
            href="/tienda/productos"
            className="group inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full text-[15px] font-semibold text-(--tienda-marca-texto) outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Ver todos los productos
            <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
        <ul aria-label="Categorías" className="mt-5 flex scroll-px-4 snap-x snap-proximity gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mt-7 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 xl:grid-cols-8 [&::-webkit-scrollbar]:hidden">
          {categorias.datos.map((categoria) => {
            const Icono = (categoria.icono === null ? undefined : iconos[categoria.icono]) ?? Package;
            const foto = categoria.foto ?? fotoPorCategoria.get(categoria.codigo);
            return (
              <li key={categoria.codigo} className="w-[132px] shrink-0 snap-start lg:w-auto">
                <Link
                  href={`/tienda/productos?cat=${categoria.codigo}`}
                  className="group relative block aspect-4/5 w-full overflow-hidden rounded-[22px] bg-linear-to-br from-(--tienda-marca-suave) to-(--tienda-lienzo) outline-none transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-(--tienda-sombra) focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-[0.97]"
                >
                  {foto === undefined ? (
                    <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center pb-8 text-(--tienda-marca-texto)">
                      <Icono className="size-12 transition-transform duration-500 group-hover:scale-110" strokeWidth={1.2} />
                    </span>
                  ) : (
                    <Image src={foto} alt="" fill sizes="(min-width: 1280px) 140px, 132px" className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.07]" />
                  )}
                  {foto === undefined ? null : <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/80 via-black/35 to-transparent" />}
                  <span className={`absolute inset-x-3 bottom-3 text-[14px] leading-tight font-semibold ${foto === undefined ? "text-(--tienda-marca-hondo)" : "text-white"}`}>{categoria.nombre}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <EspecialesDeLaTienda colecciones={especiales} />

      {estantes.length === 0 ? null : (
        <div className="grid gap-14 lg:gap-20">
          {estantes.map((estante) => (
            <FilaDeProductos key={estante.codigo} titulo={estante.titulo} enlace={`/tienda/coleccion/${estante.codigo}`} total={estante.total} productos={estante.productos} />
          ))}
        </div>
      )}

      {filas.length === 0 ? null : (
        <div className="grid gap-14 lg:gap-20">
          {filas.map((fila) => (
            <FilaDeProductos
              key={fila.categoria.codigo}
              titulo={fila.categoria.nombre}
              enlace={`/tienda/categoria/${fila.categoria.codigo}`}
              total={fila.total}
              productos={fila.productos}
            />
          ))}
        </div>
      )}

      <SucursalesDeLaTienda sucursales={listaDeSucursales} titulo="Recógelo hoy, en la sucursal que te quede cerca." />
      <GarantiaYPagos garantia={bloques.garantia} pagos={bloques.pagos} />
    </div>
  );
}
