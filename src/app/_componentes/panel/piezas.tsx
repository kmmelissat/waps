import { Gamepad2, Headphones, Laptop, Package, Plug, Smartphone, Speaker, Tablet, Watch, Camera, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { coloresDeEstadoDePedido, coloresDeTipoDeProducto, paleta } from "../paleta";

export function Tarjeta({ children, className = "", oscura = false }: { readonly children: ReactNode; readonly className?: string; readonly oscura?: boolean }) {
  return (
    <div
      className={`rounded-xl p-5 md:p-6 ${oscura ? paleta.panelOscuro : "border border-border bg-card text-card-foreground"} ${className}`}
    >
      {children}
    </div>
  );
}

export function TituloDePagina({ sobre, titulo, texto, children }: { readonly sobre?: string; readonly titulo: string; readonly texto?: string; readonly children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {sobre === undefined ? null : <p className="text-xs font-semibold text-muted-foreground">{sobre}</p>}
        <h1 className="mt-1 text-2xl font-bold tracking-tight">{titulo}</h1>
        {texto === undefined ? null : <p className="mt-2 max-w-[60ch] text-muted-foreground">{texto}</p>}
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

const iconos: Readonly<Record<string, LucideIcon>> = {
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

export function IconoDeCategoria({ icono, tamano = "md" }: { readonly icono: string | undefined; readonly tamano?: "md" | "lg" }) {
  const Icono = (icono === undefined ? undefined : iconos[icono]) ?? Package;
  const tinte = (icono === undefined ? undefined : coloresDeTipoDeProducto[icono]) ?? "bg-muted text-muted-foreground";
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full ${tinte} ${tamano === "lg" ? "size-12" : "size-10"}`}>
      <Icono className={tamano === "lg" ? "size-6" : "size-5"} />
    </span>
  );
}
