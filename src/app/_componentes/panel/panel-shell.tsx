import { ClipboardList, LayoutGrid, MessageCircle, Package, Sparkles, TrendingDown, Truck, UserRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { contactosDelComercio, marcaDelComercio } from "@/servidor/acciones/panel";
import { quienSoy } from "@/servidor/acciones/sesion";
import { BotonSalir } from "../../boton-salir";
import { paleta } from "../paleta";
import { AsistenteDelPanel } from "./asistente-del-panel";
import { fuenteDelPanel } from "./fuente-del-panel";
import { InsigniaDemoDelPanel, LogoDelPanel } from "./logo-del-panel";

export type SeccionDelPanel = "resumen" | "inventario" | "pedidos" | "entregas" | "quiebres" | "agente" | "cuenta";

const secciones = [
  { clave: "resumen", etiqueta: "Resumen", ruta: "/", Icono: LayoutGrid },
  { clave: "inventario", etiqueta: "Inventario", ruta: "/inventario", Icono: Package },
  { clave: "pedidos", etiqueta: "Pedidos", ruta: "/pedidos", Icono: ClipboardList },
  { clave: "entregas", etiqueta: "Entregas", ruta: "/entregas", Icono: Truck },
  { clave: "quiebres", etiqueta: "Quiebres", ruta: "/quiebres", Icono: TrendingDown },
  { clave: "agente", etiqueta: "Agente", ruta: "/agente", Icono: Sparkles },
] as const;

const etiquetasDeRol: Readonly<Record<string, string>> = { dueno: "Dueño", sucursal: "Sucursal", repartidor: "Repartidor" };

export async function PanelShell({ activo, children }: { readonly activo: SeccionDelPanel; readonly children: ReactNode }) {
  const yo = await quienSoy({});
  if (!yo.ok && yo.error === "sin_sesion") {
    redirect("/login");
  }
  const [marca, contactos] = await Promise.all([marcaDelComercio({}), contactosDelComercio({})]);
  const logo = marca.ok ? marca.datos.logoTexto : "comercio";
  const telefonos = contactos.ok ? contactos.datos : [];
  const nombre = yo.ok ? yo.datos.nombre : "";
  const rol = yo.ok ? (etiquetasDeRol[yo.datos.rol] ?? yo.datos.rol) : "";
  const rolActual = yo.ok ? yo.datos.rol : null;
  const visibles =
    rolActual === "repartidor"
      ? secciones.filter(({ clave }) => clave === "entregas")
      : secciones.filter(({ clave }) => clave !== "agente" || rolActual === "dueno");
  return (
    <div className={`${fuenteDelPanel.variable} min-h-dvh font-(family-name:--font-panel) text-sm ${paleta.lienzo} lg:grid lg:grid-cols-[232px_1fr]`}>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 overflow-y-auto border-r border-border bg-card px-3 py-5 lg:flex" aria-label="Menú lateral">
        <div className="flex items-center justify-between px-3 pb-5">
          <LogoDelPanel texto={logo} />
          <InsigniaDemoDelPanel />
        </div>
        <nav aria-label="Secciones" className="grid gap-1">
          {visibles.map(({ clave, etiqueta, ruta, Icono }) => (
            <Link
              key={clave}
              href={ruta}
              aria-current={clave === activo ? "page" : undefined}
              className="flex min-h-11 items-center gap-3 rounded-[8px] px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-relleno-suave aria-[current=page]:bg-relleno aria-[current=page]:text-foreground"
            >
              <Icono aria-hidden="true" className="size-5" />
              {etiqueta}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3">
          {telefonos.length === 0 ? null : (
            <div className="rounded-xl border border-border p-4 text-sm">
              <p className="mb-2 flex items-center gap-2 font-semibold">
                <MessageCircle aria-hidden="true" className="size-4 text-muted-foreground" />
                WhatsApp por área
              </p>
              <ul className="grid gap-1.5">
                {telefonos.map((contacto) => (
                  <li key={contacto.etiqueta} className="flex justify-between gap-3 text-muted-foreground">
                    <span>{contacto.etiqueta}</span>
                    <b className="shrink-0 font-semibold whitespace-nowrap text-foreground tabular-nums">{contacto.telefono}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
            <Link
              href="/cuenta"
              aria-current={activo === "cuenta" ? "page" : undefined}
              aria-label={`Mi cuenta: ${nombre}, ${rol}`}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-[8px] px-3 transition-colors hover:bg-relleno-suave aria-[current=page]:bg-relleno"
            >
              <UserRound aria-hidden="true" className="size-5 shrink-0" />
              <span className="min-w-0">
                <b className="block truncate font-medium text-foreground">{nombre}</b>
                <span className="block text-xs">{rol}</span>
              </span>
            </Link>
            <BotonSalir />
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className={`sticky top-0 z-20 flex items-center justify-between ${paleta.lienzoTranslucido} px-4 py-3 backdrop-blur-xl lg:hidden`}>
          <div className="flex items-center gap-2.5">
            <LogoDelPanel texto={logo} />
            <InsigniaDemoDelPanel />
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/cuenta"
              aria-current={activo === "cuenta" ? "page" : undefined}
              className="flex h-11 items-center rounded-[8px] px-3 text-sm font-medium text-muted-foreground aria-[current=page]:text-foreground"
            >
              Mi cuenta
            </Link>
            <BotonSalir />
          </div>
        </header>
        <main id="contenido" className="mx-auto w-full max-w-[1180px] px-4 pt-3 pb-32 lg:px-10 lg:pt-8 lg:pb-16">
          {children}
        </main>
      </div>
      <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-border bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {visibles.map(({ clave, etiqueta, ruta, Icono }) => (
          <Link
            key={clave}
            href={ruta}
            aria-current={clave === activo ? "page" : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground aria-[current=page]:text-foreground"
          >
            <span className="flex h-7 w-14 items-center justify-center rounded-full transition-colors in-aria-[current=page]:bg-relleno">
              <Icono aria-hidden="true" className="size-5" />
            </span>
            {etiqueta}
          </Link>
        ))}
      </nav>
      {rolActual === "dueno" && activo !== "agente" && activo !== "cuenta" ? <AsistenteDelPanel seccion={activo} /> : null}
    </div>
  );
}
