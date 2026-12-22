import { BadgeCheck, Clock, CreditCard, MapPin, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { EscaparateDelComercio } from "@/config/escaparate";

export type Promocion = EscaparateDelComercio["promociones"][number];

interface SucursalVisible {
  readonly id: string;
  readonly nombre: string;
  readonly direccion: string | null;
  readonly horario: string | null;
}

interface ContactoVisible {
  readonly etiqueta: string;
  readonly telefono: string;
}

const iconosDeBeneficio = [ShieldCheck, CreditCard, BadgeCheck, Store] as const;

export function BarraDeAnuncio({ texto }: { readonly texto: string }) {
  return (
    <div className="bg-(--tienda-marca-hondo) text-white">
      <p className="mx-auto max-w-[1180px] px-6 py-2.5 text-center text-[13px] leading-[1.4] tracking-normal">{texto}</p>
    </div>
  );
}

export function BeneficiosDeLaTienda({ beneficios }: { readonly beneficios: EscaparateDelComercio["beneficios"] }) {
  if (beneficios.length === 0) return null;
  return (
    <ul aria-label="Beneficios" className="grid grid-cols-1 gap-x-8 gap-y-5 px-1 py-2 sm:grid-cols-2 lg:grid-cols-4">
      {beneficios.map((beneficio, posicion) => {
        const Icono = iconosDeBeneficio[posicion % iconosDeBeneficio.length] ?? ShieldCheck;
        return (
          <li key={beneficio.titulo} className="flex items-start gap-3.5">
            <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-(--tienda-marca-suave) text-(--tienda-marca-texto)">
              <Icono className="size-5" strokeWidth={1.7} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] leading-[1.3] font-semibold">{beneficio.titulo}</h3>
              <p className="mt-0.5 text-[14px] leading-[1.4] text-muted-foreground">{beneficio.texto}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function GarantiaYPagos({ garantia, pagos }: Pick<EscaparateDelComercio, "garantia" | "pagos">) {
  if (garantia === undefined && pagos === undefined) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {garantia === undefined ? null : (
        <section id="garantia" aria-labelledby="titulo-garantia" className="scroll-mt-24 rounded-[28px] bg-(--tienda-marca-suave) p-7 lg:p-9">
          <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-white text-(--tienda-marca-texto)">
            <ShieldCheck className="size-6" strokeWidth={1.6} />
          </span>
          <h2 id="titulo-garantia" className="mt-5 text-[28px] leading-[1.1] font-bold tracking-[-0.03em]">
            {garantia.titulo}
          </h2>
          <p className="mt-3 text-[17px] leading-[1.45]">{garantia.texto}</p>
          {garantia.puntos.length === 0 ? null : (
            <ul className="mt-4 grid gap-2 text-[15px] text-foreground/70">
              {garantia.puntos.map((punto) => (
                <li key={punto} className="flex gap-2.5">
                  <BadgeCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--tienda-marca-texto)" />
                  {punto}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {pagos === undefined ? null : (
        <section id="pagos" aria-labelledby="titulo-pagos" className="scroll-mt-24 rounded-[28px] bg-(--tienda-lienzo) p-7 lg:p-9">
          <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-white text-(--tienda-marca-texto)">
            <CreditCard className="size-6" strokeWidth={1.6} />
          </span>
          <h2 id="titulo-pagos" className="mt-5 text-[28px] leading-[1.1] font-bold tracking-[-0.03em]">
            {pagos.titulo}
          </h2>
          <ul className="mt-4 divide-y divide-black/8">
            {pagos.formas.map((forma) => (
              <li key={forma.titulo} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between sm:gap-6">
                <b className="text-[15px] font-semibold">{forma.titulo}</b>
                <span className="text-[15px] text-muted-foreground sm:text-right">{forma.texto}</span>
              </li>
            ))}
          </ul>
          {pagos.nota === undefined ? null : <p className="mt-3 text-[13px] text-muted-foreground">{pagos.nota}</p>}
        </section>
      )}
    </div>
  );
}

export function SucursalesDeLaTienda({ sucursales, titulo }: { readonly sucursales: readonly SucursalVisible[]; readonly titulo: ReactNode }) {
  if (sucursales.length === 0) return null;
  return (
    <section id="sucursales" aria-labelledby="titulo-sucursales" className="grid scroll-mt-24 gap-8 lg:grid-cols-[4fr_8fr] lg:gap-14">
      <div>
        <h2 id="titulo-sucursales" className="max-w-[16ch] text-[28px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[40px]">
          {titulo}
        </h2>
        <p className="mt-3 max-w-[34ch] text-[17px] leading-[1.4] text-muted-foreground">Mira qué hay en cada sucursal antes de salir.</p>
      </div>
      <ul aria-label="Sucursales" className="grid gap-3 self-start sm:grid-cols-2">
        {sucursales.map((sucursal) => (
          <li key={sucursal.id} className="flex gap-3.5 rounded-[22px] bg-(--tienda-lienzo) p-5">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-(--tienda-marca-texto)">
              <MapPin className="size-5" strokeWidth={1.7} />
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-semibold">{sucursal.nombre}</h3>
              {sucursal.direccion === null ? null : <p className="mt-0.5 text-[14px] leading-[1.4] text-muted-foreground">{sucursal.direccion}</p>}
              {sucursal.horario === null ? null : (
                <p className="mt-1.5 flex items-center gap-1.5 text-[14px] text-foreground/75">
                  <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                  {sucursal.horario}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PieDeLaTienda({
  nombre,
  sucursales,
  contactos,
  escaparate,
}: {
  readonly nombre: string;
  readonly sucursales: readonly SucursalVisible[];
  readonly contactos: readonly ContactoVisible[];
  readonly escaparate: Pick<EscaparateDelComercio, "garantia" | "pagos" | "redes" | "aviso">;
}) {
  const informacion = [
    ...(escaparate.pagos === undefined ? [] : [{ texto: escaparate.pagos.titulo, enlace: "/tienda#pagos" }]),
    ...(escaparate.garantia === undefined ? [] : [{ texto: escaparate.garantia.titulo, enlace: "/tienda#garantia" }]),
    { texto: "Seguir mi pedido", enlace: "/tienda/pedido" },
  ];
  const enlaceDeColumna = "inline-flex min-h-11 items-center rounded-md text-[14px] text-white/70 transition-colors duration-200 hover:text-white focus-visible:ring-3 focus-visible:ring-white/50 outline-none";
  const titulo = "text-[14px] font-semibold text-white";
  return (
    <footer className="mt-8 bg-(--tienda-marca-hondo) pb-20 text-white lg:pb-0">
      <div className="mx-auto grid w-full max-w-[1180px] grid-cols-2 gap-x-6 gap-y-8 px-6 py-12 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr] lg:gap-x-10 lg:py-16">
        <div className="col-span-2 lg:col-span-1">
          <h2 className="text-[28px] leading-none font-bold tracking-[-0.03em]">{nombre}</h2>
          <p className="mt-4 max-w-[32ch] text-[14px] leading-[1.55] text-white/70">Esto es un demo. No se cobra nada. Los productos, precios y existencias son de prueba.</p>
          {escaparate.redes.length === 0 ? null : (
            <ul aria-label="Redes" className="mt-3 flex flex-wrap gap-x-5">
              {escaparate.redes.map((red) => (
                <li key={red.etiqueta}>
                  <a href={red.url} target="_blank" rel="noopener noreferrer" className={enlaceDeColumna}>
                    {red.etiqueta}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        {sucursales.length === 0 ? null : (
          <nav aria-label="Sucursales del pie">
            <h2 className={titulo}>Sucursales</h2>
            <ul className="mt-2">
              {sucursales.map((sucursal) => (
                <li key={sucursal.id}>
                  <Link href="/tienda#sucursales" className={enlaceDeColumna}>
                    {sucursal.nombre}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <nav aria-label="Información">
          <h2 className={titulo}>Información</h2>
          <ul className="mt-2">
            {informacion.map((enlace) => (
              <li key={enlace.texto}>
                <Link href={enlace.enlace} className={enlaceDeColumna}>
                  {enlace.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {contactos.length === 0 ? null : (
          <div className="col-span-2 lg:col-span-1">
            <h2 className={titulo}>Escríbenos</h2>
            <ul aria-label="Contacto" className="mt-3 grid gap-2 text-[14px] text-white/70">
              {contactos.map((contacto) => (
                <li key={contacto.etiqueta} className="flex justify-between gap-6">
                  <span>{contacto.etiqueta}</span>
                  <b className="font-semibold whitespace-nowrap text-white tabular-nums">{contacto.telefono}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {escaparate.aviso === undefined ? null : (
        <div className="border-t border-white/12">
          <p className="mx-auto w-full max-w-[1180px] px-6 py-5 text-[13px] text-white/60">{escaparate.aviso}</p>
        </div>
      )}
    </footer>
  );
}
