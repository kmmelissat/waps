import Link from "next/link";
import type { ReactNode } from "react";
import { contactosDelComercio, marcaDelComercio } from "@/servidor/acciones/panel";
import { InsigniaDemo, Logo } from "../panel/logo";
import { NavegacionInferior, NavegacionSuperior } from "./navegacion-de-tienda";

export async function TiendaShell({ children }: { readonly children: ReactNode }) {
  const [marca, contactos] = await Promise.all([marcaDelComercio({}), contactosDelComercio({})]);
  const logo = marca.ok ? marca.datos.logoTexto : "comercio";
  const telefonos = contactos.ok ? contactos.datos : [];
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-black/5 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 w-full max-w-[1180px] items-center justify-between gap-4 px-6">
          <Link href="/tienda" className="flex min-h-11 items-center gap-2.5">
            <Logo texto={logo} />
            <InsigniaDemo />
          </Link>
          <NavegacionSuperior />
        </div>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-[1180px] flex-1 px-6 pt-10 pb-16 lg:pt-16">
        {children}
      </main>
      <footer className="border-t border-black/5 bg-muted/60 pb-24 lg:pb-0">
        <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-6 py-10 lg:grid-cols-2">
          <p className="max-w-[44ch] text-sm text-muted-foreground">Esto es un demo. No se cobra nada. Los productos, precios y existencias son de prueba.</p>
          {telefonos.length === 0 ? null : (
            <ul aria-label="Contacto" className="grid gap-1.5 text-sm text-muted-foreground lg:justify-self-end">
              {telefonos.map((contacto) => (
                <li key={contacto.etiqueta} className="flex justify-between gap-6">
                  <span>{contacto.etiqueta}</span>
                  <b className="font-semibold whitespace-nowrap text-foreground tabular-nums">{contacto.telefono}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </footer>
      <NavegacionInferior />
    </div>
  );
}
