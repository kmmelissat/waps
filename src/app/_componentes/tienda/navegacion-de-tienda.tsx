"use client";
import { House, LayoutGrid, PackageSearch, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cantidadEnElCarrito, useCarrito } from "./carrito/almacen";

function EtiquetaDeSeccion({ etiqueta, cantidad }: { readonly etiqueta: string; readonly cantidad: number }) {
  return (
    <>
      {etiqueta}
      {etiqueta === "Carrito" && cantidad > 0 ? (
        <span key={cantidad} className="pulso ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground tabular-nums">
          {cantidad}
        </span>
      ) : null}
    </>
  );
}

const secciones = [
  { etiqueta: "Inicio", ruta: "/tienda", Icono: House },
  { etiqueta: "Productos", ruta: "/tienda/productos", Icono: LayoutGrid },
  { etiqueta: "Carrito", ruta: "/tienda/carrito", Icono: ShoppingBag },
  { etiqueta: "Mi pedido", ruta: "/tienda/pedido", Icono: PackageSearch },
] as const;

function estaActiva(ruta: string, actual: string): boolean {
  return ruta === "/tienda" ? actual === ruta : actual === ruta || actual.startsWith(`${ruta}/`);
}

export function NavegacionSuperior() {
  const actual = usePathname();
  const cantidad = cantidadEnElCarrito(useCarrito());
  return (
    <nav aria-label="Secciones de la tienda" className="hidden items-center gap-1 lg:flex">
      {secciones.map(({ etiqueta, ruta }) => (
        <Link
          key={ruta}
          href={ruta}
          aria-current={estaActiva(ruta, actual) ? "page" : undefined}
          className="inline-flex min-h-10 items-center rounded-full px-4 text-[15px] text-foreground/70 transition-colors duration-200 outline-none hover:bg-(--tienda-lienzo) hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-(--tienda-marca-suave) aria-[current=page]:font-semibold aria-[current=page]:text-(--tienda-marca-hondo)"
        >
          <EtiquetaDeSeccion etiqueta={etiqueta} cantidad={cantidad} />
        </Link>
      ))}
    </nav>
  );
}

export function NavegacionInferior() {
  const actual = usePathname();
  const cantidad = cantidadEnElCarrito(useCarrito());
  return (
    <nav
      aria-label="Secciones de la tienda, abajo"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 bg-white/85 pb-[env(safe-area-inset-bottom)] shadow-[0_-0.5px_0_rgb(0_0_0/0.1)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
    >
      {secciones.map(({ etiqueta, ruta, Icono }) => (
        <Link
          key={ruta}
          href={ruta}
          aria-current={estaActiva(ruta, actual) ? "page" : undefined}
          className="group flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors duration-200 aria-[current=page]:text-(--tienda-marca-hondo)"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-300 group-aria-[current=page]:bg-(--tienda-marca-suave)">
            <Icono aria-hidden="true" className="size-6" strokeWidth={1.6} />
          </span>
          <span>
            <EtiquetaDeSeccion etiqueta={etiqueta} cantidad={cantidad} />
          </span>
        </Link>
      ))}
    </nav>
  );
}
