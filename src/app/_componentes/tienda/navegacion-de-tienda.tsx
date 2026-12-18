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
        <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground tabular-nums">{cantidad}</span>
      ) : null}
    </>
  );
}

const secciones = [
  { etiqueta: "Inicio", ruta: "/tienda", Icono: House },
  { etiqueta: "Categorías", ruta: "/tienda/categorias", Icono: LayoutGrid },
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
          className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-muted-foreground transition-colors duration-300 hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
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
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-black/5 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      {secciones.map(({ etiqueta, ruta, Icono }) => (
        <Link
          key={ruta}
          href={ruta}
          aria-current={estaActiva(ruta, actual) ? "page" : undefined}
          className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground aria-[current=page]:text-foreground"
        >
          <span className="flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-300 in-aria-[current=page]:bg-primary in-aria-[current=page]:text-primary-foreground">
            <Icono aria-hidden="true" className="size-5" />
          </span>
          <span>
            <EtiquetaDeSeccion etiqueta={etiqueta} cantidad={cantidad} />
          </span>
        </Link>
      ))}
    </nav>
  );
}
