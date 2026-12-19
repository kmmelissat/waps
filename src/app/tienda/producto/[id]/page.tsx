import { ChevronLeft, MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { textoDeAgotadoEnTodas, textosDeDisponibilidadEnSucursal } from "@/config/tienda";
import { productoDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../../../_componentes/ui/button";
import { paleta } from "../../../_componentes/paleta";
import { BotonAgregarAlCarrito } from "../../../_componentes/tienda/carrito/boton-agregar";
import { EtiquetaDeDisponibilidad, FotoDelProducto } from "../../../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

export default async function FichaDeProducto({ params }: { readonly params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ficha = await productoDeLaTienda({ id });
  if (!ficha.ok && (ficha.error === "entrada_invalida" || ficha.detalle === "no_encontrado")) {
    notFound();
  }
  if (!ficha.ok) {
    return (
      <section className="py-16 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">No pudimos cargar este producto</h1>
        <Link href={`/tienda/producto/${id}`} className={`${buttonVariants({ size: "lg" })} mt-6`}>
          Reintentar
        </Link>
      </section>
    );
  }
  const producto = ficha.datos;
  return (
    <section>
      <Link
        href={`/tienda/categoria/${producto.categoria.codigo}`}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        {producto.categoria.nombre}
      </Link>
      <div className="mt-4 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <FotoDelProducto nombre={producto.nombre} icono={producto.icono} />
        <div className="grid content-start gap-8">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">{producto.nombre}</h1>
            <p className="mt-3 text-3xl font-medium tabular-nums">{producto.precio}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <EtiquetaDeDisponibilidad disponibilidad={producto.disponibilidad} />
              {producto.disponibilidad === "agotado" ? <span className="text-sm text-muted-foreground">{textoDeAgotadoEnTodas}</span> : null}
            </div>
          </div>

          {producto.datos.length === 0 ? null : (
            <ul aria-label="Datos del producto" className="divide-y divide-black/5 rounded-xl border border-border">
              {producto.datos.map((fila) => (
                <li key={fila.etiqueta} className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5 text-sm">
                  <span className="text-muted-foreground">{fila.etiqueta}</span>
                  <b className="text-right font-semibold">{fila.valor}</b>
                </li>
              ))}
            </ul>
          )}

          <div>
            <h2 className="text-lg font-semibold">Dónde lo recoges</h2>
            <ul aria-label="Dónde lo recoges" className="mt-3 divide-y divide-black/5 rounded-xl border border-border">
              {producto.sucursales.map((sucursal) => (
                <li key={sucursal.id} className="flex min-h-14 items-center justify-between gap-4 px-4 py-3">
                  <span className="min-w-0">
                    <b className="block text-sm font-semibold">{sucursal.nombre}</b>
                    {sucursal.horario === null ? null : <span className="block text-xs text-muted-foreground">{sucursal.horario}</span>}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${sucursal.disponible > 0 ? paleta.exito : paleta.neutro}`}
                  >
                    {sucursal.disponible > 0 ? textosDeDisponibilidadEnSucursal.hay : textosDeDisponibilidadEnSucursal.noHay}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <BotonAgregarAlCarrito
            productoId={producto.id}
            nombre={producto.nombre}
            precioCentavos={producto.precioCentavos}
            porUnidad={producto.tipo === "unidad"}
            agotado={producto.disponibilidad === "agotado"}
          />

          {producto.whatsapp === null ? null : (
            <a href={producto.whatsapp} target="_blank" rel="noopener noreferrer" className={`${buttonVariants({ size: "lg", variant: "secondary" })} w-full lg:w-fit`}>
              <MessageCircle aria-hidden="true" className="size-4" />
              Preguntar por WhatsApp
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
