import { Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { escaparateVacio, type EscaparateDelComercio } from "@/config/escaparate";
import { contactosDelComercio, marcaDelComercio } from "@/servidor/acciones/panel";
import { escaparateDeLaTienda, sucursalesDeLaTienda } from "@/servidor/acciones/tienda";
import { InsigniaDemo, Logo } from "../panel/logo";
import { BotonDeWhatsapp } from "./boton-de-whatsapp";
import { BuscadorDeLaTienda } from "./buscador-de-la-tienda";
import { BarraDeAnuncio, PieDeLaTienda } from "./escaparate";
import { NavegacionInferior, NavegacionSuperior } from "./navegacion-de-tienda";

export async function TiendaShell({ children }: { readonly children: ReactNode }) {
  const [marca, contactos, escaparate, sucursales] = await Promise.all([
    marcaDelComercio({}),
    contactosDelComercio({}),
    escaparateDeLaTienda({}),
    sucursalesDeLaTienda({}),
  ]);
  const logo = marca.ok ? marca.datos.logoTexto : "comercio";
  const nombre = marca.ok ? marca.datos.nombreVisible : "Comercio";
  const vacio: EscaparateDelComercio = escaparateVacio();
  const datosDelEscaparate = escaparate.ok ? escaparate.datos : vacio;
  const whatsapp = escaparate.ok ? escaparate.datos.whatsapp : null;
  return (
    <div className="tienda flex min-h-dvh flex-col bg-background text-foreground">
      {datosDelEscaparate.anuncio === undefined ? null : <BarraDeAnuncio texto={datosDelEscaparate.anuncio} />}
      <header className="sticky top-0 z-20 bg-white/85 shadow-[0_0.5px_0_rgb(0_0_0/0.1)] backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex min-h-16 w-full max-w-[1180px] items-center justify-between gap-4 px-4 lg:px-6">
          <Link href="/tienda" className="flex min-h-11 items-center gap-2.5">
            <Logo texto={logo} />
            <InsigniaDemo />
          </Link>
          <div className="flex items-center gap-2">
            <div className="hidden w-60 lg:block">
              <BuscadorDeLaTienda compacto />
            </div>
            <Link href="/tienda/buscar" aria-label="Buscar productos" className="inline-flex size-11 items-center justify-center rounded-full lg:hidden">
              <Search aria-hidden="true" className="size-5" />
            </Link>
            <NavegacionSuperior />
          </div>
        </div>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-4 pb-4 lg:px-6 lg:pt-6">
        {children}
      </main>
      <PieDeLaTienda
        nombre={nombre}
        sucursales={sucursales.ok ? sucursales.datos : []}
        contactos={contactos.ok ? contactos.datos : []}
        escaparate={datosDelEscaparate}
      />
      {whatsapp === null ? null : <BotonDeWhatsapp enlace={whatsapp} />}
      <NavegacionInferior />
    </div>
  );
}
