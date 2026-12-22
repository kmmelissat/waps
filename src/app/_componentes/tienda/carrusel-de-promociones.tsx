"use client";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { paletaDeAdornos, paletaDeCarrusel } from "../paleta";
import { Anillo, Confeti, Destello, Garabato, Puntos, Rayas, Regalo, Sello } from "./adornos-de-promocion";
import type { Promocion } from "./escaparate";
import type { ProductoParaTarjeta } from "./tarjeta-de-producto";

const segundosPorDiapositiva = 7;
const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function fechaLarga(iso: string): string {
  const [, mes, dia] = iso.split("-").map(Number);
  const nombre = meses[(mes ?? 1) - 1] ?? "";
  return `${dia ?? ""} de ${nombre}`;
}

function entrada(activa: boolean, retraso: number): { className: string; style: React.CSSProperties | undefined } {
  return activa ? { className: "entrada", style: { "--retraso": `${retraso}ms` } as React.CSSProperties } : { className: "", style: undefined };
}

function Foto({ producto, tamano }: { readonly producto: ProductoParaTarjeta; readonly tamano: string }) {
  return producto.foto === null ? null : <Image src={producto.foto} alt="" fill sizes={tamano} className="object-cover" />;
}

function ProductoFlotante({ producto, giro, retraso, className }: { readonly producto: ProductoParaTarjeta; readonly giro: number; readonly retraso: number; readonly className: string }) {
  return (
    <Link
      href={`/tienda/producto/${producto.id}`}
      tabIndex={-1}
      aria-hidden="true"
      style={{ "--giro": `${giro}deg`, "--retraso": `${retraso}ms` } as React.CSSProperties}
      className={`flotar relative block w-[150px] rounded-[22px] bg-white p-2.5 text-foreground shadow-[0_24px_60px_-18px_rgb(0_0_0/0.45)] ${className}`}
    >
      <span className="relative block aspect-square overflow-hidden rounded-[16px] bg-(--tienda-lienzo)">
        <Foto producto={producto} tamano="172px" />
      </span>
      <span className="mt-2 block truncate px-1 text-[13px] font-semibold">{producto.nombre}</span>
      <span className="block px-1 pb-0.5 text-[16px] font-bold tabular-nums">{producto.precio}</span>
    </Link>
  );
}

interface Datos {
  readonly promocion: Promocion;
  readonly cuotas: number | null;
  readonly productos: readonly ProductoParaTarjeta[];
  readonly activa: boolean;
}

function Texto({ promocion, activa, claseDeEtiqueta, claseDeTexto, claseDeBoton, claseDeTitulo }: { readonly promocion: Promocion; readonly activa: boolean; readonly claseDeEtiqueta: string; readonly claseDeTexto: string; readonly claseDeBoton: string; readonly claseDeTitulo?: string }) {
  return (
    <div className="relative z-10 max-w-[520px]">
      {promocion.etiqueta === undefined ? null : (
        <p className={`${entrada(activa, 0).className} inline-flex rounded-full px-3 py-1 text-[13px] font-semibold ${claseDeEtiqueta}`} style={entrada(activa, 0).style}>
          {promocion.etiqueta}
        </p>
      )}
      <h2 className={`${entrada(activa, 80).className} mt-2.5 max-w-[12ch] text-[34px] leading-[1.02] font-bold tracking-[-0.035em] lg:text-[54px] ${claseDeTitulo ?? ""}`} style={entrada(activa, 80).style}>
        {promocion.titulo}
      </h2>
      <p className={`${entrada(activa, 160).className} mt-2.5 max-w-[28ch] text-[15px] leading-[1.35] lg:text-[18px] ${claseDeTexto}`} style={entrada(activa, 160).style}>
        {promocion.texto}
      </p>
      <div className={`${entrada(activa, 240).className} mt-5`} style={entrada(activa, 240).style}>
        <Link
          href={promocion.enlace ?? "/tienda/productos"}
          className={`group inline-flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-transform duration-200 ease-out active:scale-[0.97] after:absolute after:inset-0 after:z-10 after:content-[''] ${claseDeBoton}`}
        >
          {promocion.enlace === undefined ? "Ver productos" : "Ver ahora"}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  );
}

function Navidad({ promocion, productos, activa }: Datos) {
  const [uno, otro] = productos;
  return (
    <>
      <span aria-hidden="true" className={`absolute inset-0 ${paletaDeCarrusel.navidad.fondo}`} />
      <span aria-hidden="true" className="absolute -right-24 -bottom-40 size-[420px] rounded-full border border-white/10" />
      <span aria-hidden="true" className="absolute -right-8 -bottom-24 size-[300px] rounded-full border border-white/10" />
      <span aria-hidden="true" className="absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,0.35)_1.2px,transparent_1.4px)] [background-position:0_0] [background-size:46px_46px] opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <Rayas className="-top-12 -left-20 h-[240px] w-[420px] -rotate-12 [mask-image:linear-gradient(to_right,black,transparent)]" />
      <Regalo className="-right-10 -bottom-6 w-[150px] lg:-right-6 lg:-bottom-10 lg:w-[290px]" retraso={150} />
      <Destello className="top-6 right-[38%] size-6 lg:size-8" color={paletaDeAdornos.amarillo} />
      <Destello className="top-14 right-6 size-4 lg:top-10 lg:right-[34%] lg:size-6" color={paletaDeAdornos.blanco} retraso={700} />
      <Destello className="bottom-8 left-[46%] size-5 lg:bottom-12 lg:size-7" color={paletaDeAdornos.fucsia} retraso={1300} />
      <Destello className="top-1/2 right-3 hidden size-5 lg:block" color={paletaDeAdornos.amarillo} retraso={400} />
      <Confeti className="top-10 left-[52%] h-2 w-5 rounded-sm" color={paletaDeAdornos.fucsia} giro={30} />
      <Confeti className="top-24 right-[30%] size-2.5" color={paletaDeAdornos.amarillo} giro={0} retraso={900} />
      <Confeti className="bottom-16 left-[40%] h-2 w-6 rounded-sm" color={paletaDeAdornos.celeste} giro={-35} retraso={500} />
      <Confeti className="bottom-24 right-[46%] hidden size-2 lg:block" color={paletaDeAdornos.blanco} giro={0} retraso={1500} />
      <Garabato className="bottom-5 left-6 hidden w-24 lg:block" color={paletaDeAdornos.amarillo} />
      <div className="relative flex h-full w-full items-center px-6 text-white lg:px-[92px]">
        <div>
          {promocion.vigenciaHasta === undefined ? null : (
            <p className={`${entrada(activa, 0).className} mb-3 inline-flex items-center gap-2 rounded-full ${paletaDeCarrusel.etiquetaDeOferta} px-3 py-1 text-[13px] font-semibold`} style={entrada(activa, 0).style}>
              Hasta el {fechaLarga(promocion.vigenciaHasta)}
            </p>
          )}
          <Texto promocion={{ ...promocion, etiqueta: undefined }} activa={activa} claseDeEtiqueta="" claseDeTexto="text-white/80" claseDeBoton="bg-white text-foreground" />
        </div>
      </div>
      {uno === undefined ? null : (
        <div aria-hidden="true" className="pointer-events-none absolute top-1/2 right-48 hidden -translate-y-1/2 lg:block">
          <div className="relative h-[250px] w-[330px]">
            <ProductoFlotante producto={uno} giro={-5} retraso={250} className="absolute top-0 left-4" />
            {otro === undefined ? null : <ProductoFlotante producto={otro} giro={6} retraso={380} className="absolute top-12 right-4" />}
          </div>
        </div>
      )}
    </>
  );
}

function Cuotas({ promocion, cuotas, productos, activa }: Datos) {
  const [uno] = productos;
  return (
    <>
      <span aria-hidden="true" className={`absolute inset-0 ${paletaDeCarrusel.cuotas.fondo}`} />
      <span aria-hidden="true" className="pointer-events-none absolute -top-32 -left-24 size-[360px] rounded-full border-[28px] border-white/10" />
      <span aria-hidden="true" className="pointer-events-none absolute -right-20 -bottom-44 size-[420px] rounded-full bg-white/10" />
      <Puntos className="top-6 right-1/3 hidden h-24 w-40 opacity-40 lg:block" color={paletaDeAdornos.blanco} />
      <Destello className="top-8 right-[44%] size-7 lg:size-9" color={paletaDeAdornos.amarillo} />
      <Destello className="bottom-10 left-[42%] size-5" color={paletaDeAdornos.blanco} retraso={900} />
      <Destello className="top-1/2 right-4 hidden size-6 lg:block" color={paletaDeAdornos.celeste} retraso={500} />
      <Confeti className="top-16 left-[46%] size-3" color={paletaDeAdornos.amarillo} giro={0} retraso={300} />
      <Confeti className="bottom-20 left-[36%] h-2 w-6 rounded-sm" color={paletaDeAdornos.fucsia} giro={-30} retraso={800} />
      <Garabato className="bottom-6 left-6 hidden w-24 lg:block" color={paletaDeAdornos.celeste} />
      <Sello
        className="right-3 bottom-3 lg:top-8 lg:right-[34px] lg:bottom-auto"
        tono="amarillo"
        giro={8}
        lineas={cuotas === null ? ["Sin tarjeta", "CrediWaps"] : [`Hasta ${cuotas}`, "cuotas"]}
      />
      {cuotas === null ? null : (
        <span
          aria-hidden="true"
          className="absolute -right-4 -bottom-16 text-[260px] leading-none font-bold tracking-[-0.06em] text-white/20 select-none lg:right-10 lg:-bottom-24 lg:text-[420px]"
        >
          {cuotas}
        </span>
      )}
      <div className={`relative flex h-full w-full items-center px-6 ${paletaDeCarrusel.cuotas.texto} lg:px-[92px]`}>
        <Texto promocion={promocion} activa={activa} claseDeEtiqueta={paletaDeCarrusel.cuotas.etiqueta} claseDeTexto={paletaDeCarrusel.cuotas.suave} claseDeBoton={paletaDeCarrusel.cuotas.boton} />
      </div>
      {uno === undefined || uno.cuota === undefined ? null : (
        <div aria-hidden="true" className="pointer-events-none absolute top-1/2 right-28 hidden -translate-y-1/2 lg:block">
          <div className="flotar w-[240px] rounded-[26px] bg-white p-3 text-foreground shadow-[0_30px_70px_-24px_rgb(11_42_68/0.55)]" style={{ "--giro": "3deg" } as React.CSSProperties}>
            <span className="relative block aspect-[4/3] overflow-hidden rounded-[18px] bg-(--tienda-lienzo)">
              <Foto producto={uno} tamano="240px" />
            </span>
            <span className="mt-3 block truncate px-1 text-[14px] font-semibold">{uno.nombre}</span>
            <span className={`mt-0.5 block px-1 pb-1 text-[15px] font-bold ${paletaDeCarrusel.cuota} tabular-nums`}>{uno.cuota}</span>
          </div>
        </div>
      )}
    </>
  );
}

function LikeNew({ promocion, productos, activa }: Datos) {
  const [uno] = productos;
  return (
    <>
      <span aria-hidden="true" className={`absolute inset-0 ${paletaDeCarrusel.likeNew.fondo}`} />
      <span aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 size-[340px] rounded-full bg-white/25" />
      <Anillo className="top-1/2 -right-24 size-[400px] -translate-y-1/2 lg:right-4 lg:size-[500px]" color={paletaDeAdornos.morado} />
      <Puntos className="top-5 left-[46%] hidden h-20 w-36 opacity-30 lg:block" color={paletaDeAdornos.morado} />
      <Sello className="top-4 right-4 lg:top-9 lg:right-[470px]" tono="morado" giro={-9} lineas={["Garantía", "5 meses"]} />
      <Destello className="top-8 left-[44%] size-6 lg:size-8" color={paletaDeAdornos.fucsia} />
      <Destello className="bottom-8 left-[50%] size-5" color={paletaDeAdornos.morado} retraso={900} />
      <Destello className="top-1/2 right-[30%] hidden size-6 lg:block" color={paletaDeAdornos.blanco} retraso={400} />
      <Confeti className="top-20 left-[56%] size-3" color={paletaDeAdornos.rojo} giro={0} retraso={200} />
      <Confeti className="bottom-14 left-[42%] h-2 w-6 rounded-sm" color={paletaDeAdornos.morado} giro={35} retraso={700} />
      <Garabato className="bottom-6 left-6 hidden w-24 lg:block" color={paletaDeAdornos.fucsia} />
      {uno === undefined ? null : (
        <div aria-hidden="true" className="absolute top-1/2 -right-16 size-[320px] -translate-y-1/2 lg:right-16 lg:size-[400px]">
          <span className="absolute inset-0 rounded-full bg-white/60" />
          <span className="absolute inset-6 overflow-hidden rounded-full bg-white shadow-[0_30px_70px_-24px_rgb(120_50_20/0.5)]">
            <Foto producto={uno} tamano="360px" />
          </span>
        </div>
      )}
      <div className={`relative flex h-full w-full items-center px-6 ${paletaDeCarrusel.likeNew.texto} lg:px-[92px]`}>
        <Texto promocion={promocion} activa={activa} claseDeEtiqueta={paletaDeCarrusel.likeNew.etiqueta} claseDeTexto={paletaDeCarrusel.likeNew.suave} claseDeBoton={paletaDeCarrusel.likeNew.boton} />
      </div>
    </>
  );
}

function Otra({ promocion, productos, activa }: Datos) {
  return (
    <>
      <span aria-hidden="true" className={`absolute inset-0 ${paletaDeCarrusel.violeta.fondo}`} />
      <span aria-hidden="true" className="pointer-events-none absolute -top-28 right-1/4 size-[320px] rounded-full border-[26px] border-white/10" />
      <Puntos className="bottom-6 left-[44%] hidden h-20 w-40 opacity-30 lg:block" color={paletaDeAdornos.blanco} />
      <Destello className="top-8 right-[40%] size-7 lg:size-9" color={paletaDeAdornos.amarillo} />
      <Destello className="bottom-10 right-8 size-5 lg:right-[38%]" color={paletaDeAdornos.fucsia} retraso={800} />
      <Destello className="top-12 right-6 size-4" color={paletaDeAdornos.celeste} retraso={1400} />
      <Confeti className="top-1/2 left-[48%] size-3" color={paletaDeAdornos.fucsia} giro={0} retraso={300} />
      <Confeti className="bottom-20 left-[40%] h-2 w-6 rounded-sm" color={paletaDeAdornos.amarillo} giro={30} retraso={600} />
      <Garabato className="top-6 left-6 hidden w-24 lg:block" color={paletaDeAdornos.lila} />
      <div className="relative flex h-full w-full items-center px-6 text-white lg:px-[92px]">
        <Texto promocion={promocion} activa={activa} claseDeEtiqueta="bg-white/15 text-white" claseDeTexto="text-white/80" claseDeBoton={paletaDeCarrusel.violeta.botonClaro} />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute top-0 right-16 hidden h-full items-end gap-4 lg:flex">
        {productos.slice(0, 3).map((producto, indice) => (
          <span key={producto.id} className={`relative block w-[130px] overflow-hidden rounded-t-[999px] bg-white/10 ${["h-[210px]", "h-[260px]", "h-[180px]"][indice] ?? "h-[200px]"}`}>
            <Foto producto={producto} tamano="130px" />
          </span>
        ))}
      </div>
    </>
  );
}

const disenos = [Navidad, Cuotas, LikeNew, Otra] as const;

function Diapositiva({ promocion, posicion, total, destacados, cuotas, activa }: { readonly promocion: Promocion; readonly posicion: number; readonly total: number; readonly destacados: readonly ProductoParaTarjeta[]; readonly cuotas: number | null; readonly activa: boolean }) {
  const conImagen = promocion.imagen !== undefined;
  const Diseno = disenos[posicion % disenos.length] ?? Navidad;
  const productos = destacados.length === 0 ? [] : [0, 1, 2].map((indice) => destacados[(posicion * 2 + indice) % destacados.length]).filter((producto): producto is ProductoParaTarjeta => producto !== undefined);
  return (
    <li
      role="group"
      aria-roledescription="diapositiva"
      aria-label={`${posicion + 1} de ${total}`}
      className="relative flex h-[300px] w-full shrink-0 snap-center items-center overflow-hidden lg:h-[360px]"
    >
      {conImagen ? (
        <>
          <Image src={promocion.imagen ?? ""} alt="" fill sizes="(min-width: 1180px) 1132px, 100vw" preload={posicion === 0} className="object-cover" />
          <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/70 via-black/20 to-transparent" />
          <div className="relative flex h-full w-full items-center px-6 text-white lg:px-[92px]">
            <Texto promocion={promocion} activa={activa} claseDeEtiqueta="bg-white/15" claseDeTexto="text-white/85" claseDeBoton="bg-white text-foreground" />
          </div>
        </>
      ) : (
        <Diseno promocion={promocion} cuotas={cuotas} productos={productos} activa={activa} />
      )}
    </li>
  );
}

export function CarruselDePromociones({ promociones, destacados, cuotas }: { readonly promociones: readonly Promocion[]; readonly destacados: readonly ProductoParaTarjeta[]; readonly cuotas?: number | undefined }) {
  const pista = useRef<HTMLUListElement>(null);
  const detenido = useRef(false);
  const [actual, setActual] = useState(0);
  const total = promociones.length;

  const ir = useCallback((destino: number) => {
    const elemento = pista.current;
    if (elemento === null) return;
    const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    elemento.scrollTo({ left: destino * elemento.clientWidth, behavior: reducido ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    if (total < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const reloj = window.setInterval(() => {
      if (detenido.current || document.hidden) return;
      const elemento = pista.current;
      if (elemento === null) return;
      const siguiente = (Math.round(elemento.scrollLeft / elemento.clientWidth) + 1) % total;
      elemento.scrollTo({ left: siguiente * elemento.clientWidth, behavior: "smooth" });
    }, segundosPorDiapositiva * 1000);
    return () => {
      window.clearInterval(reloj);
    };
  }, [total]);

  if (total === 0) return null;
  const parar = () => {
    detenido.current = true;
  };
  const botonDeFlecha =
    "absolute top-1/2 z-20 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-foreground shadow-[0_4px_16px_rgb(0_0_0/0.14)] backdrop-blur transition-[background-color,transform] duration-200 hover:bg-white active:scale-95 lg:flex";
  return (
    <section aria-roledescription="carrusel" aria-label="Promociones" className="grid gap-1" onPointerEnter={parar} onFocus={parar} onTouchStart={parar}>
      <div className="relative overflow-hidden rounded-[28px] lg:rounded-[36px]">
        <ul
          ref={pista}
          onScroll={(evento) => {
            const elemento = evento.currentTarget;
            setActual(Math.round(elemento.scrollLeft / elemento.clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {promociones.map((promocion, posicion) => (
            <Diapositiva key={promocion.titulo} promocion={promocion} posicion={posicion} total={total} destacados={destacados} cuotas={cuotas ?? null} activa={posicion === 0} />
          ))}
        </ul>
        {total < 2 ? null : (
          <>
            <button
              type="button"
              aria-label="Promoción anterior"
              onClick={() => {
                ir((actual - 1 + total) % total);
              }}
              className={`${botonDeFlecha} left-5`}
            >
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Promoción siguiente"
              onClick={() => {
                ir((actual + 1) % total);
              }}
              className={`${botonDeFlecha} right-5`}
            >
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
          </>
        )}
      </div>
      {total < 2 ? null : (
        <div className="flex justify-center">
          {promociones.map((promocion, posicion) => (
            <button
              key={promocion.titulo}
              type="button"
              aria-label={`Ir a la promoción ${posicion + 1}`}
              aria-current={posicion === actual ? "true" : undefined}
              onClick={() => {
                ir(posicion);
              }}
              className="group flex h-11 w-9 items-center justify-center"
            >
              <span className="h-2 w-2 rounded-full bg-foreground/25 transition-[width,background-color] duration-300 group-aria-[current=true]:w-6 group-aria-[current=true]:bg-(--tienda-marca)" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
