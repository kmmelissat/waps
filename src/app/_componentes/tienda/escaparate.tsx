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

export function BarraDeAnuncio({ texto }: { readonly texto: string }) {
  return (
    <div className="bg-muted text-foreground">
      <p className="mx-auto max-w-[1180px] px-6 py-2.5 text-center text-xs leading-[1.4] tracking-normal">{texto}</p>
    </div>
  );
}

export function BannerDePromociones({ promociones }: { readonly promociones: readonly Promocion[] }) {
  if (promociones.length === 0) return null;
  return (
    <ul aria-label="Promociones" className={`grid gap-3 ${promociones.length > 1 ? "lg:grid-cols-3" : ""}`}>
      {promociones.slice(0, 3).map((promocion, posicion) => {
        const oscura = posicion === 0;
        return (
          <li key={promocion.titulo}>
            <article
              className={`flex h-full min-h-60 flex-col items-center justify-center gap-2 rounded-[28px] px-6 py-10 text-center lg:min-h-80 ${oscura ? "bg-foreground text-background" : "bg-muted text-foreground"}`}
            >
              <span className={`text-sm font-semibold ${oscura ? "text-orange-400" : "text-orange-700"}`}>{promocion.etiqueta ?? "Promoción"}</span>
              <h2 className="max-w-[16ch] text-[28px] leading-[1.1] font-bold tracking-[-0.025em] lg:text-[32px]">{promocion.titulo}</h2>
              <p className={`max-w-[30ch] text-[17px] leading-[1.35] ${oscura ? "text-background/75" : "text-muted-foreground"}`}>{promocion.texto}</p>
            </article>
          </li>
        );
      })}
    </ul>
  );
}

export function BeneficiosDeLaTienda({ beneficios }: { readonly beneficios: EscaparateDelComercio["beneficios"] }) {
  if (beneficios.length === 0) return null;
  return (
    <ul aria-label="Beneficios" className="grid grid-cols-2 gap-x-6 gap-y-6 rounded-[22px] bg-muted px-5 py-6 lg:grid-cols-4 lg:gap-x-10 lg:px-8">
      {beneficios.map((beneficio) => (
        <li key={beneficio.titulo}>
          <h3 className="text-[15px] leading-[1.3] font-semibold">{beneficio.titulo}</h3>
          <p className="mt-1 text-[13px] leading-[1.4] text-muted-foreground">{beneficio.texto}</p>
        </li>
      ))}
    </ul>
  );
}

export function GarantiaYPagos({ garantia, pagos }: Pick<EscaparateDelComercio, "garantia" | "pagos">) {
  if (garantia === undefined && pagos === undefined) return null;
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {garantia === undefined ? null : (
        <section id="garantia" aria-labelledby="titulo-garantia" className="scroll-mt-24 rounded-[28px] bg-muted p-6 lg:p-8">
          <h2 id="titulo-garantia" className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em]">
            {garantia.titulo}
          </h2>
          <p className="mt-3 text-[17px] leading-[1.4]">{garantia.texto}</p>
          {garantia.puntos.length === 0 ? null : (
            <ul className="mt-4 grid gap-1.5 text-[15px] text-muted-foreground">
              {garantia.puntos.map((punto) => (
                <li key={punto}>{punto}</li>
              ))}
            </ul>
          )}
        </section>
      )}
      {pagos === undefined ? null : (
        <section id="pagos" aria-labelledby="titulo-pagos" className="scroll-mt-24 rounded-[28px] bg-muted p-6 lg:p-8">
          <h2 id="titulo-pagos" className="text-[28px] leading-[1.1] font-bold tracking-[-0.025em]">
            {pagos.titulo}
          </h2>
          <ul className="mt-4 divide-y divide-black/10">
            {pagos.formas.map((forma) => (
              <li key={forma.titulo} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:justify-between sm:gap-6">
                <b className="text-[15px] font-semibold">{forma.titulo}</b>
                <span className="text-[15px] text-muted-foreground sm:text-right">{forma.texto}</span>
              </li>
            ))}
          </ul>
          {pagos.nota === undefined ? null : <p className="mt-3 text-xs text-muted-foreground">{pagos.nota}</p>}
        </section>
      )}
    </div>
  );
}

export function SucursalesDeLaTienda({ sucursales, titulo }: { readonly sucursales: readonly SucursalVisible[]; readonly titulo: ReactNode }) {
  if (sucursales.length === 0) return null;
  return (
    <section id="sucursales" aria-labelledby="titulo-sucursales" className="grid scroll-mt-24 gap-8 lg:grid-cols-[5fr_7fr] lg:gap-16">
      <div>
        <h2 id="titulo-sucursales" className="text-[28px] leading-[1.15] font-bold tracking-[-0.025em] lg:text-[48px] lg:leading-[1.08]">
          {titulo}
        </h2>
        <p className="mt-3 max-w-[34ch] text-[19px] leading-[1.35] text-muted-foreground">Mira qué hay en cada sucursal antes de salir.</p>
      </div>
      <ul aria-label="Sucursales" className="divide-y divide-black/10 self-start overflow-hidden rounded-[22px] bg-muted">
        {sucursales.map((sucursal) => (
          <li key={sucursal.id} className="flex min-h-[68px] flex-col justify-center px-5 py-3.5">
            <h3 className="text-base font-semibold">{sucursal.nombre}</h3>
            {sucursal.direccion === null ? null : <p className="text-[13px] text-muted-foreground">{sucursal.direccion}</p>}
            {sucursal.horario === null ? null : <p className="text-[13px] text-muted-foreground">{sucursal.horario}</p>}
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
  const enlaceDeColumna = "inline-flex min-h-11 items-center text-xs text-muted-foreground hover:text-foreground hover:underline";
  return (
    <footer className="bg-muted pb-24 lg:pb-0">
      <div className="mx-auto grid w-full max-w-[1180px] gap-8 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h2 className="text-xs font-semibold">{nombre}</h2>
          <p className="mt-2 max-w-[32ch] text-xs leading-[1.5] text-muted-foreground">Esto es un demo. No se cobra nada. Los productos, precios y existencias son de prueba.</p>
          {escaparate.redes.length === 0 ? null : (
            <ul aria-label="Redes" className="mt-2 flex flex-wrap gap-x-4">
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
            <h2 className="text-xs font-semibold">Sucursales</h2>
            <ul className="mt-1">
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
          <h2 className="text-xs font-semibold">Información</h2>
          <ul className="mt-1">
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
          <div>
            <h2 className="text-xs font-semibold">Escríbenos</h2>
            <ul aria-label="Contacto" className="mt-2 grid gap-1.5 text-xs text-muted-foreground">
              {contactos.map((contacto) => (
                <li key={contacto.etiqueta} className="flex justify-between gap-6">
                  <span>{contacto.etiqueta}</span>
                  <b className="font-semibold whitespace-nowrap text-foreground tabular-nums">{contacto.telefono}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {escaparate.aviso === undefined ? null : (
        <p className="mx-auto w-full max-w-[1180px] border-t border-black/10 px-6 py-4 text-xs text-muted-foreground">{escaparate.aviso}</p>
      )}
    </footer>
  );
}
