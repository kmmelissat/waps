"use client";
import { MessageCircle } from "lucide-react";
import { usePathname } from "next/navigation";
import { paleta } from "../paleta";

const rutasSinBoton = ["/tienda/producto", "/tienda/carrito", "/tienda/compra", "/tienda/pedido"];

export function BotonDeWhatsapp({ enlace }: { readonly enlace: string }) {
  const actual = usePathname();
  if (rutasSinBoton.some((ruta) => actual === ruta || actual.startsWith(`${ruta}/`))) return null;
  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      className={`fixed right-4 bottom-20 z-20 inline-flex size-14 items-center justify-center rounded-full ${paleta.botonDeWhatsapp} text-white shadow-[0_4px_16px_rgb(0_0_0/0.2)] transition-transform duration-200 active:scale-95 lg:right-6 lg:bottom-6`}
    >
      <MessageCircle aria-hidden="true" className="size-7" />
    </a>
  );
}
