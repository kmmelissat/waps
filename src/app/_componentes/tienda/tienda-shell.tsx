import Link from "next/link";
import type { ReactNode } from "react";
import { contactosDelComercio, marcaDelComercio } from "@/servidor/acciones/panel";
import { escaparateDeLaTienda, sucursalesDeLaTienda } from "@/servidor/acciones/tienda";
import { InsigniaDemo, Logo } from "../panel/logo";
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
  const datosDelEscaparate = escaparate.ok ? escaparate.datos : { promociones: [], beneficios: [], redes: [] };
  return (
    <div className="tienda flex min-h-dvh flex-col bg-background text-foreground">
      {datosDelEscaparate.anuncio === undefined ? null : <BarraDeAnuncio texto={datosDelEscaparate.anuncio} />}
      <header className="sticky top-0 z-20 bg-white/80 shadow-[0_0.5px_0_rgb(0_0_0/0.12)] backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex min-h-14 w-full max-w-[1180px] items-center justify-between gap-4 px-6 lg:min-h-12">
          <Link href="/tienda" className="flex min-h-11 items-center gap-2.5">
            <Logo texto={logo} />
            <InsigniaDemo />
          </Link>
          <NavegacionSuperior />
        </div>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-8 pb-20 lg:px-6 lg:pt-14">
        {children}
      </main>
      <PieDeLaTienda
        nombre={nombre}
        sucursales={sucursales.ok ? sucursales.datos : []}
        contactos={contactos.ok ? contactos.datos : []}
        escaparate={datosDelEscaparate}
      />
      <NavegacionInferior />
    </div>
  );
}
