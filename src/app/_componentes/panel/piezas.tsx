import { Gamepad2, Headphones, Laptop, Package, Plug, Smartphone, Speaker, Tablet, Watch, Camera, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function Tarjeta({ children, className = "", oscura = false }: { readonly children: ReactNode; readonly className?: string; readonly oscura?: boolean }) {
  return (
    <div
      className={`rounded-xl p-5 md:p-6 ${oscura ? "bg-[#1c1c1e] text-white" : "border border-border bg-card text-card-foreground"} ${className}`}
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

const estilosDeEstado: Readonly<Record<string, { readonly fondo: string; readonly punto: string }>> = {
  reservado: { fondo: "bg-[#fcefb6] text-[#4a3b00]", punto: "bg-[#c99a00]" },
  pagado: { fondo: "bg-[#dce8ff] text-[#12307a]", punto: "bg-[#1c68fc]" },
  preparado: { fondo: "bg-[#ddf2e8] text-[#14573b]", punto: "bg-[#2f9e6b]" },
  entregado: { fondo: "bg-[#bfe6d2] text-[#0f4a31]", punto: "bg-[#14573b]" },
  cancelado: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#8a8b90]" },
  vencido: { fondo: "bg-[#ecece9] text-[#4c4d52]", punto: "bg-[#c0392b]" },
};

export function InsigniaDeEstado({ estado, etiqueta }: { readonly estado: string; readonly etiqueta: string }) {
  const estilo = estilosDeEstado[estado] ?? { fondo: "bg-muted text-foreground", punto: "bg-muted-foreground" };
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

const tintes: Readonly<Record<string, string>> = {
  celular: "bg-[#e3f4eb] text-[#1d6b49]",
  laptop: "bg-[#e5edff] text-[#1c4fc4]",
  tableta: "bg-[#efe9ff] text-[#5634cc]",
  reloj: "bg-[#ffe9e3] text-[#b4472b]",
  consola: "bg-[#e5edff] text-[#1c4fc4]",
  camara: "bg-[#fff3d6] text-[#8a6100]",
  bocina: "bg-[#ffe6f1] text-[#b02a6a]",
  accesorio: "bg-[#ecece9] text-[#4c4d52]",
};

export function IconoDeCategoria({ icono, tamano = "md" }: { readonly icono: string | undefined; readonly tamano?: "md" | "lg" }) {
  const Icono = (icono === undefined ? undefined : iconos[icono]) ?? Package;
  const tinte = (icono === undefined ? undefined : tintes[icono]) ?? "bg-muted text-muted-foreground";
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full ${tinte} ${tamano === "lg" ? "size-12" : "size-10"}`}>
      <Icono className={tamano === "lg" ? "size-6" : "size-5"} />
    </span>
  );
}
