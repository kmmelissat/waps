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
}

const puntosDeDisponibilidad: Readonly<Record<Disponibilidad, string>> = {
  hoy_aqui: "bg-emerald-600",
  hoy: "bg-emerald-600",
  otra_sucursal: "bg-amber-500",
  agotado: "bg-zinc-300",
};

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
  const fondo = sobreTile ? "" : "rounded-3xl bg-muted";
  if (foto !== null) {
    return (
      <div className={`relative aspect-square w-full ${fondo}`}>
        <Image src={foto} alt={nombre} fill sizes="(min-width: 1024px) 540px, 50vw" className="object-contain p-5 mix-blend-multiply" />
      </div>
    );
  }
  return (
    <div role="img" aria-label={`Foto pendiente de ${nombre}`} className={`flex aspect-square w-full items-center justify-center ${fondo}`}>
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
  return (
    <article className="h-full">
      <Link
        href={`/tienda/producto/${producto.id}`}
        className="flex h-full flex-col items-center gap-1 rounded-[28px] bg-muted px-4 pt-4 pb-6 text-center transition-transform duration-300 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.985] lg:px-6 lg:pt-6 lg:pb-8"
      >
        <div className="w-full max-w-64 px-3">
          <FotoDelProducto nombre={producto.nombre} icono={producto.icono} foto={producto.foto} sobreTile />
        </div>
        <h3 className="mt-2 text-[17px] leading-[1.25] font-semibold tracking-[-0.02em] lg:text-[19px]">{producto.nombre}</h3>
        <span className="text-[15px] tabular-nums">{producto.precio}</span>
        <span className="mt-auto pt-2">
          <EtiquetaDeDisponibilidad disponibilidad={producto.disponibilidad} />
        </span>
      </Link>
    </article>
  );
}
