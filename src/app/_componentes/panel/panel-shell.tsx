import { ClipboardList, LayoutGrid, Package } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { marcaDelComercio } from "@/servidor/acciones/panel";
import { quienSoy } from "@/servidor/acciones/sesion";
import { BotonSalir } from "../../boton-salir";
import { InsigniaDemo, Logo } from "./logo";

export type SeccionDelPanel = "resumen" | "inventario";

const secciones = [
  { clave: "resumen", etiqueta: "Resumen", ruta: "/", Icono: LayoutGrid },
  { clave: "inventario", etiqueta: "Inventario", ruta: "/inventario", Icono: Package },
] as const;

const etiquetasDeRol: Readonly<Record<string, string>> = { dueno: "Dueño", sucursal: "Sucursal", repartidor: "Repartidor" };

function Pronto({ ancho }: { readonly ancho: "lateral" | "inferior" }) {
  const base = "flex items-center text-muted-foreground";
  return ancho === "lateral" ? (
    <span aria-disabled="true" className={`${base} min-h-11 gap-3 rounded-2xl px-3.5 text-sm font-semibold`}>
      <ClipboardList aria-hidden="true" className="size-5" />
      Pedidos
      <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold">Pronto</span>
    </span>
  ) : (
    <span aria-disabled="true" className={`${base} min-h-14 flex-col justify-center gap-0.5 text-[11px] font-semibold`}>
      <ClipboardList aria-hidden="true" className="size-5" />
      Pedidos · Pronto
    </span>
  );
}

export async function PanelShell({ activo, children }: { readonly activo: SeccionDelPanel; readonly children: ReactNode }) {
  const yo = await quienSoy({});
  if (!yo.ok && yo.error === "sin_sesion") {
    redirect("/login");
  }
  const marca = await marcaDelComercio({});
  const logo = marca.ok ? marca.datos.logoTexto : "comercio";
  const nombre = yo.ok ? yo.datos.nombre : "";
  const rol = yo.ok ? (etiquetasDeRol[yo.datos.rol] ?? yo.datos.rol) : "";
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-9 border-r border-border px-6 py-8 lg:flex" aria-label="Menú lateral">
        <div className="flex flex-col items-start gap-3">
          <Logo texto={logo} />
          <InsigniaDemo />
        </div>
        <nav aria-label="Secciones" className="grid gap-1">
          {secciones.map(({ clave, etiqueta, ruta, Icono }) => (
            <Link
              key={clave}
              href={ruta}
              aria-current={clave === activo ? "page" : undefined}
              className="flex min-h-11 items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
            >
              <Icono aria-hidden="true" className="size-5" />
              {etiqueta}
            </Link>
          ))}
          <Pronto ancho="lateral" />
        </nav>
        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-4 text-[13px] text-muted-foreground">
          <p>
            <b className="block text-foreground">{nombre}</b>
            {rol} · datos de prueba
          </p>
          <BotonSalir />
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/92 px-6 py-3 backdrop-blur lg:hidden">
          <Logo texto={logo} />
          <div className="flex items-center gap-3">
            <InsigniaDemo />
            <BotonSalir />
          </div>
        </header>
        <main id="contenido" className="mx-auto w-full max-w-[1240px] px-6 pt-6 pb-32 lg:px-14 lg:pt-14 lg:pb-20">
          {children}
        </main>
      </div>
      <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {secciones.map(({ clave, etiqueta, ruta, Icono }) => (
          <Link
            key={clave}
            href={ruta}
            aria-current={clave === activo ? "page" : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-muted-foreground aria-[current=page]:text-foreground"
          >
            <Icono aria-hidden="true" className="size-5" />
            {etiqueta}
          </Link>
        ))}
        <Pronto ancho="inferior" />
      </nav>
    </div>
  );
}
