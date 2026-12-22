import { ArrowUpRight, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { TarjetaDeProducto, type ProductoParaTarjeta } from "./tarjeta-de-producto";

export interface ColeccionParaPortada {
  readonly codigo: string;
  readonly titulo: string;
  readonly pie: string | null;
  readonly total: number;
  readonly productos: readonly ProductoParaTarjeta[];
}

const tonos = [
  { panel: "bg-(--tienda-marca-hondo) text-white", pie: "text-white/70", boton: "bg-white text-foreground", columnas: "lg:col-span-7" },
  { panel: "bg-(--marca-acento) text-foreground", pie: "text-foreground/65", boton: "bg-foreground text-background", columnas: "lg:col-span-5" },
  { panel: "bg-(--tienda-marca-suave) text-foreground", pie: "text-(--tienda-marca-texto)", boton: "bg-foreground text-background", columnas: "lg:col-span-5" },
  { panel: "bg-(--tienda-lienzo) text-foreground", pie: "text-foreground/65", boton: "bg-foreground text-background", columnas: "lg:col-span-7" },
] as const;

function Foto({ producto, tamano }: { readonly producto: ProductoParaTarjeta; readonly tamano: string }) {
  return producto.foto === null ? null : <Image src={producto.foto} alt="" fill sizes={tamano} className="object-cover" />;
}

function ArteDelEspecial({ variante, productos, total }: { readonly variante: number; readonly productos: readonly ProductoParaTarjeta[]; readonly total: number }) {
  const fotos = productos.filter((producto) => producto.foto !== null);
  const [a, b, c, d] = fotos;
  if (a === undefined) {
    return (
      <span aria-hidden="true" className="pointer-events-none absolute -right-3 -bottom-10 text-[190px] leading-none font-bold tracking-[-0.06em] text-current/10 transition-transform duration-500 ease-out select-none group-hover:-translate-y-2 lg:right-4 lg:text-[260px]">
        {total}
      </span>
    );
  }
  const base = "pointer-events-none absolute transition-transform duration-500 ease-out";
  if (variante === 0) {
    return (
      <div aria-hidden="true" className={`${base} right-5 bottom-0 flex items-end gap-3 group-hover:-translate-y-2 lg:right-8`}>
        <span className="relative block h-[150px] w-[110px] overflow-hidden rounded-t-[999px] bg-white/10 lg:h-[230px] lg:w-[150px]">
          <Foto producto={a} tamano="150px" />
        </span>
        {b === undefined ? null : (
          <span className="relative hidden h-[190px] w-[150px] overflow-hidden rounded-t-[999px] bg-white/10 lg:block">
            <Foto producto={b} tamano="150px" />
          </span>
        )}
      </div>
    );
  }
  if (variante === 1) {
    return (
      <div aria-hidden="true" className={`${base} -right-12 -bottom-14 size-[210px] overflow-hidden rounded-full bg-white shadow-[0_24px_50px_-18px_rgb(0_0_0/0.4)] group-hover:scale-105 lg:-right-10 lg:-bottom-12 lg:size-[270px]`}>
        <Foto producto={a} tamano="270px" />
      </div>
    );
  }
  if (variante === 2) {
    return (
      <div aria-hidden="true" className={`${base} right-5 bottom-5 flex -space-x-4 group-hover:-translate-x-1`}>
        {[a, b, c].filter((producto): producto is ProductoParaTarjeta => producto !== undefined).map((producto) => (
          <span key={producto.id} className="relative block size-[84px] overflow-hidden rounded-full bg-white shadow-md ring-4 ring-(--tienda-marca-suave) lg:size-[112px]">
            <Foto producto={producto} tamano="112px" />
          </span>
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden="true" className={`${base} right-5 bottom-5 grid grid-cols-2 gap-2 group-hover:-translate-y-1 lg:right-8`}>
      {[a, b, c, d].filter((producto): producto is ProductoParaTarjeta => producto !== undefined).map((producto, lugar) => (
        <span key={producto.id} className={`relative block size-[78px] overflow-hidden bg-white shadow-sm lg:size-[104px] ${["rounded-tl-[34px] rounded-[14px]", "rounded-[14px]", "rounded-[14px]", "rounded-br-[34px] rounded-[14px]"][lugar] ?? ""}`}>
          <Foto producto={producto} tamano="104px" />
        </span>
      ))}
    </div>
  );
}

export function EspecialesDeLaTienda({ colecciones }: { readonly colecciones: readonly ColeccionParaPortada[] }) {
  const conProductos = colecciones.filter((coleccion) => coleccion.total > 0);
  if (conProductos.length === 0) return null;
  return (
    <section aria-label="Especiales" className="-mx-4 min-w-0 lg:mx-0">
      <ul className="flex scroll-px-4 snap-x snap-proximity gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:grid lg:auto-rows-[320px] lg:grid-cols-12 lg:gap-4 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {conProductos.slice(0, 4).map((coleccion, posicion) => {
          const tono = tonos[posicion % tonos.length] ?? tonos[0];
          return (
            <li key={coleccion.codigo} className={`h-[340px] w-[286px] shrink-0 snap-start lg:h-auto lg:w-auto ${tono.columnas}`}>
              <article className={`group relative flex h-full flex-col overflow-hidden rounded-[28px] p-6 transition-transform duration-300 ease-out active:scale-[0.985] lg:p-8 ${tono.panel}`}>
                <span aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 size-[200px] rounded-full border-[22px] border-current/8" />
                <span aria-hidden="true" className="pointer-events-none absolute right-1/3 -bottom-10 size-[120px] rounded-full bg-current/6" />
                <h2 className="relative max-w-[11ch] text-[28px] leading-[1.06] font-bold tracking-[-0.03em] lg:text-[36px]">{coleccion.titulo}</h2>
                <p className={`relative mt-2 text-[15px] font-medium ${tono.pie}`}>{coleccion.pie ?? `${coleccion.total} productos`}</p>
                <ArteDelEspecial variante={posicion % tonos.length} productos={coleccion.productos} total={coleccion.total} />
                <span className="relative mt-3 inline-flex w-fit rounded-full bg-current/10 px-3 py-1 text-[13px] font-semibold">{coleccion.total === 1 ? "1 producto" : `${coleccion.total} productos`}</span>
                <Link
                  href={`/tienda/coleccion/${coleccion.codigo}`}
                  aria-label={`${coleccion.titulo}: ver productos`}
                  className={`mt-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 after:absolute after:inset-0 after:rounded-[28px] after:content-[''] ${tono.boton}`}
                >
                  <ArrowUpRight aria-hidden="true" className="size-5" />
                </Link>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FilaDeProductos({
  titulo,
  enlace,
  total,
  productos,
}: {
  readonly titulo: string;
  readonly enlace: string;
  readonly total: number;
  readonly productos: readonly ProductoParaTarjeta[];
}) {
  return (
    <section aria-label={titulo} className="-mx-4 min-w-0 overflow-x-clip lg:mx-0">
      <div className="flex items-center justify-between gap-4 px-4 lg:px-0">
        <h2 className="text-[24px] leading-[1.15] font-bold tracking-[-0.025em] lg:text-[32px]">{titulo}</h2>
        <Link
          href={enlace}
          className="group inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-full text-[15px] font-semibold text-(--tienda-marca-texto) outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          Ver todo{total > productos.length ? ` (${total})` : ""}
          <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>
      <ul className="mt-4 flex scroll-px-4 snap-x snap-proximity gap-3.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] lg:mt-5 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {productos.map((producto) => (
          <li key={producto.id} className="w-[172px] shrink-0 snap-start lg:w-auto">
            <TarjetaDeProducto producto={producto} />
          </li>
        ))}
      </ul>
    </section>
  );
}
