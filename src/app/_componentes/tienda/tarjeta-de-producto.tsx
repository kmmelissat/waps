import { textosDeDisponibilidad } from "@/config/tienda";
import type { Disponibilidad } from "@/dominio/tienda";
import { IconoDeCategoria } from "../panel/piezas";

export interface ProductoParaTarjeta {
  readonly id: string;
  readonly nombre: string;
  readonly icono: string | null;
  readonly precio: string;
  readonly disponibilidad: Disponibilidad;
}

const estilosDeDisponibilidad: Readonly<Record<Disponibilidad, string>> = {
  hoy_aqui: "bg-[#ddf2e8] text-[#14573b]",
  hoy: "bg-[#ddf2e8] text-[#14573b]",
  otra_sucursal: "bg-[#fcefb6] text-[#4a3b00]",
  agotado: "bg-[#ecece9] text-[#4c4d52]",
};

export function FotoDelProducto({ nombre, icono }: { readonly nombre: string; readonly icono: string | null }) {
  return (
    <div role="img" aria-label={`Foto pendiente de ${nombre}`} className="relative flex aspect-square items-center justify-center rounded-xl bg-muted">
      <IconoDeCategoria icono={icono ?? undefined} tamano="lg" />
      <span aria-hidden="true" className="absolute bottom-2.5 left-3 text-xs font-semibold text-muted-foreground">
        Foto pendiente
      </span>
    </div>
  );
}

export function TarjetaDeProducto({ producto }: { readonly producto: ProductoParaTarjeta }) {
  return (
    <article className="flex h-full flex-col gap-3">
      <FotoDelProducto nombre={producto.nombre} icono={producto.icono} />
      <div className="flex flex-1 flex-col gap-1.5">
        <h3 className="text-base leading-5 font-semibold">{producto.nombre}</h3>
        <p className="text-lg font-medium tabular-nums">{producto.precio}</p>
        <p className={`mt-auto inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-semibold ${estilosDeDisponibilidad[producto.disponibilidad]}`}>
          {textosDeDisponibilidad[producto.disponibilidad]}
        </p>
      </div>
    </article>
  );
}
