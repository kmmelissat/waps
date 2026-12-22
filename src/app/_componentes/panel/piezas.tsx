import { Gamepad2, Headphones, Laptop, Package, Plug, Smartphone, Speaker, Tablet, Watch, Camera, type LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { coloresDeEstadoDePedido, coloresDeTipoDeProducto } from "../paleta";

export function Tarjeta({ children, className = "" }: { readonly children: ReactNode; readonly className?: string }) {
  return <div className={`rounded-xl border border-border bg-card p-4 text-card-foreground md:p-6 ${className}`}>{children}</div>;
}

export function EncabezadoDeTarjeta({
  titulo,
  idDelTitulo,
  enlace,
}: {
  readonly titulo: string;
  readonly idDelTitulo?: string;
  readonly enlace?: { readonly texto: string; readonly ruta: string };
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id={idDelTitulo} className="text-sm font-semibold">
        {titulo}
      </h2>
      {enlace === undefined ? null : (
        <Link href={enlace.ruta} className="-my-3 -mr-2 inline-flex min-h-11 items-center gap-0.5 rounded-[8px] px-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
          {enlace.texto}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}

export function TituloDePagina({ sobre, titulo, texto, children }: { readonly sobre?: string; readonly titulo: string; readonly texto?: string; readonly children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {sobre === undefined ? null : <p className="text-sm text-muted-foreground">{sobre}</p>}
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {texto === undefined ? null : <p className="mt-1 max-w-[60ch] text-muted-foreground">{texto}</p>}
      </div>
      {children}
    </header>
  );
}

export function InsigniaDeEstado({ estado, etiqueta }: { readonly estado: string; readonly etiqueta: string }) {
  const estilo = coloresDeEstadoDePedido[estado] ?? { fondo: "bg-muted text-foreground", punto: "bg-muted-foreground" };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${estilo.fondo}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${estilo.punto}`} />
      {etiqueta}
    </span>
  );
}

export const iconos: Readonly<Record<string, LucideIcon>> = {
  celular: Smartphone,
  laptop: Laptop,
  tableta: Tablet,
  reloj: Watch,
  consola: Gamepad2,
  camara: Camera,
  bocina: Speaker,
  audifonos: Headphones,
  accesorio: Plug,
};

export function MiniaturaDeProducto({ foto, icono, nombre }: { readonly foto: string | null; readonly icono: string | undefined; readonly nombre: string }) {
  if (foto === null) {
    return <IconoDeCategoria icono={icono} />;
  }
  return (
    <span className="relative inline-block size-12 shrink-0 overflow-hidden rounded-xl border border-border bg-white">
      <Image src={foto} alt={nombre} fill unoptimized={foto.startsWith("/api/")} sizes="48px" className="object-contain p-0.5" />
    </span>
  );
}

export function IconoDeCategoria({ icono, tamano = "md" }: { readonly icono: string | undefined; readonly tamano?: "md" | "lg" }) {
  const Icono = (icono === undefined ? undefined : iconos[icono]) ?? Package;
  const tinte = (icono === undefined ? undefined : coloresDeTipoDeProducto[icono]) ?? "bg-muted text-muted-foreground";
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full ${tinte} ${tamano === "lg" ? "size-12" : "size-10"}`}>
      <Icono className={tamano === "lg" ? "size-6" : "size-5"} />
    </span>
  );
}
