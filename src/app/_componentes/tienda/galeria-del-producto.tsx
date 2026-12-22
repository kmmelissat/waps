"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { FotoDelProducto } from "./tarjeta-de-producto";

export function GaleriaDelProducto({ nombre, icono, fotos }: { readonly nombre: string; readonly icono: string | null; readonly fotos: readonly string[] }) {
  const pista = useRef<HTMLUListElement>(null);
  const [actual, setActual] = useState(0);
  if (fotos.length === 0) {
    return <FotoDelProducto nombre={nombre} icono={icono} foto={null} />;
  }
  const ir = (destino: number) => {
    const elemento = pista.current;
    if (elemento === null) return;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    elemento.scrollTo({ left: destino * elemento.clientWidth, behavior: reducido ? "auto" : "smooth" });
  };
  const varias = fotos.length > 1;
  const flecha =
    "absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground shadow-[0_4px_16px_rgb(0_0_0/0.14)] backdrop-blur transition-[background-color,transform,opacity] duration-200 hover:bg-white active:scale-95 disabled:opacity-0 lg:flex";
  return (
    <div className={`grid gap-3 lg:gap-4 ${varias ? "lg:grid-cols-[76px_1fr]" : ""}`}>
      <div className="relative order-1 overflow-hidden rounded-[28px] bg-(--tienda-lienzo) lg:order-2">
        <ul
          ref={pista}
          aria-roledescription="carrusel"
          aria-label={`Fotos de ${nombre}`}
          onScroll={(evento) => {
            const elemento = evento.currentTarget;
            setActual(Math.round(elemento.scrollLeft / elemento.clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {fotos.map((foto, posicion) => (
            <li key={foto} aria-label={`${posicion + 1} de ${fotos.length}`} className="relative aspect-square w-full shrink-0 snap-center">
              <Image
                src={foto}
                alt={posicion === 0 ? nombre : `${nombre}, foto ${posicion + 1}`}
                fill
                sizes="(min-width: 1024px) 540px, 100vw"
                preload={posicion === 0}
                unoptimized={foto.startsWith("/api/")}
                className="object-contain p-6 mix-blend-multiply lg:p-10"
              />
            </li>
          ))}
        </ul>
        {varias ? (
          <>
            <button type="button" aria-label="Foto anterior" disabled={actual === 0} onClick={() => { ir(actual - 1); }} className={`${flecha} left-4`}>
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <button type="button" aria-label="Foto siguiente" disabled={actual === fotos.length - 1} onClick={() => { ir(actual + 1); }} className={`${flecha} right-4`}>
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
            <p aria-hidden="true" className="absolute right-4 bottom-4 rounded-full bg-white/80 px-2.5 py-1 text-[12px] font-semibold tabular-nums backdrop-blur lg:hidden">
              {actual + 1}/{fotos.length}
            </p>
          </>
        ) : null}
      </div>
      {varias ? (
        <ul aria-label="Miniaturas" className="order-2 flex gap-2.5 overflow-x-auto [scrollbar-width:none] lg:order-1 lg:flex-col lg:overflow-visible [&::-webkit-scrollbar]:hidden">
          {fotos.map((foto, posicion) => (
            <li key={foto} className="shrink-0">
              <button
                type="button"
                aria-label={`Ver foto ${posicion + 1}`}
                aria-current={posicion === actual ? "true" : undefined}
                onClick={() => { ir(posicion); }}
                className="relative block size-16 overflow-hidden rounded-2xl bg-(--tienda-lienzo) ring-2 ring-transparent transition-[box-shadow,opacity] duration-200 outline-none hover:opacity-80 focus-visible:ring-ring aria-[current=true]:ring-(--tienda-marca-texto) lg:size-[76px]"
              >
                <Image src={foto} alt="" fill sizes="76px" unoptimized={foto.startsWith("/api/")}className="object-contain p-1.5 mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
