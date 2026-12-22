import Image from "next/image";
import Link from "next/link";
import { textosDeDisponibilidad } from "@/config/tienda";
import type { Disponibilidad } from "@/dominio/tienda";
import { ProductoDibujado } from "./producto-dibujado";

export interface ProductoParaTarjeta {
  readonly id: string;
  readonly nombre: string;
  readonly icono: string | null;
  readonly foto: string | null;
  readonly precio: string;
  readonly disponibilidad: Disponibilidad;
  readonly marca?: string;
  readonly detalle?: string;
  readonly etiquetas?: readonly string[];
  readonly precioAnterior?: string;
  readonly ahorro?: string;
  readonly cuota?: string;
}

const puntosDeDisponibilidad: Readonly<Record<Disponibilidad, string>> = {
  hoy_aqui: "bg-emerald-600",
  hoy: "bg-emerald-600",
  otra_sucursal: "bg-amber-500",
  agotado: "bg-zinc-300",
};

export function TarjetaDelMercado({ producto }: { readonly producto: ProductoParaTarjeta }) {
  const esLikeNew = (producto.etiquetas ?? []).includes("Like new");
  const agotado = producto.disponibilidad === "agotado";
  const aviso = producto.disponibilidad === "otra_sucursal" ? "Solo en otra sucursal" : null;
  const enOferta = producto.precioAnterior !== undefined;
  return (
    <article className="relative h-full">
      <Link
        href={`/tienda/producto/${producto.id}`}
        className="group flex h-full flex-col rounded-[26px] bg-white p-2 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_8px_24px_-12px_rgb(0_0_0/0.14)] outline-none transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_2px_4px_rgb(0_0_0/0.05),0_22px_40px_-16px_rgb(0_0_0/0.24)] focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-[0.985]"
      >
        <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-linear-to-br from-(--tienda-marca-suave) to-(--tienda-lienzo)">
          {producto.foto === null ? (
            <div role="img" aria-label={`Foto pendiente de ${producto.nombre}`} className="flex size-full items-center justify-center p-8 transition-transform duration-500 ease-out group-hover:scale-105">
              <ProductoDibujado icono={producto.icono} />
            </div>
          ) : (
            <Image
              src={producto.foto}
              alt={producto.nombre}
              fill
              sizes="(min-width: 1280px) 280px, (min-width: 768px) 30vw, 50vw"
              className={`object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06] ${agotado ? "opacity-40 grayscale" : ""}`}
            />
          )}
          <div className="absolute inset-x-2.5 top-2.5 flex flex-wrap items-start gap-1.5">
            {producto.ahorro === undefined ? null : (
              <span className="rounded-full bg-(--marca-acento) px-2.5 py-1 text-[12px] leading-none font-semibold text-foreground shadow-sm">Ahorra {producto.ahorro}</span>
            )}
            {esLikeNew ? (
              <span className="rounded-full bg-white/85 px-2.5 py-1 text-[12px] leading-none font-semibold text-(--tienda-marca-texto) shadow-sm backdrop-blur">Like new</span>
            ) : null}
          </div>
          {agotado ? <span className="absolute right-2.5 bottom-2.5 rounded-full bg-foreground px-2.5 py-1 text-[12px] leading-none font-semibold text-background">Agotado</span> : null}
        </div>
        <div className="flex flex-1 flex-col px-2 pt-3 pb-2">
          {producto.marca === undefined ? null : <p className="text-[12px] leading-none font-semibold tracking-[0.04em] text-(--tienda-marca-texto) uppercase">{producto.marca}</p>}
          <h3 className="mt-1.5 line-clamp-2 min-h-[2.5em] text-[15px] leading-tight font-semibold tracking-[-0.01em]">{producto.nombre}</h3>
          {producto.detalle === undefined ? null : <p className="mt-1 truncate text-[13px] text-muted-foreground">{producto.detalle}</p>}
          <div className="mt-auto pt-2.5">
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-[18px] leading-none font-bold tracking-[-0.02em] tabular-nums">{producto.precio}</span>
              {enOferta ? (
                <s className="text-[13px] text-muted-foreground tabular-nums">
                  <span className="sr-only">Antes </span>
                  {producto.precioAnterior}
                </s>
              ) : null}
            </p>
            {producto.cuota === undefined ? null : <p className="mt-1 text-[13px] font-medium text-(--tienda-marca-texto)">{producto.cuota}</p>}
            {aviso === null ? null : <p className="mt-1 text-[13px] text-muted-foreground">{aviso}</p>}
            {producto.disponibilidad === "hoy" || producto.disponibilidad === "hoy_aqui" ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-600" />
                {textosDeDisponibilidad[producto.disponibilidad]}
              </p>
            ) : null}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function FotoDelProducto({
  nombre,
  icono,
  foto,
  sobreTile = false,
}: {
  readonly nombre: string;
  readonly icono: string | null;
  readonly foto: string | null;
  readonly sobreTile?: boolean;
}) {
  const fondo = sobreTile ? "" : "rounded-[28px] bg-(--tienda-lienzo)";
  if (foto !== null) {
    return (
      <div className={`relative aspect-square w-full ${fondo}`}>
        <Image src={foto} alt={nombre} fill sizes="(min-width: 1024px) 540px, 50vw" className="rounded-[28px] object-cover" />
      </div>
    );
  }
  return (
    <div role="img" aria-label={`Foto pendiente de ${nombre}`} className={`flex aspect-square w-full items-center justify-center p-12 ${fondo}`}>
      <ProductoDibujado icono={icono} />
    </div>
  );
}

export function EtiquetaDeDisponibilidad({ disponibilidad }: { readonly disponibilidad: Disponibilidad }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-foreground">
      <span aria-hidden="true" className={`size-2 rounded-full ${puntosDeDisponibilidad[disponibilidad]}`} />
      {textosDeDisponibilidad[disponibilidad]}
    </span>
  );
}

export function TarjetaDeProducto({ producto }: { readonly producto: ProductoParaTarjeta }) {
  return <TarjetaDelMercado producto={producto} />;
}
