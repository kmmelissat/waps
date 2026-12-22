import { ChevronLeft, MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { textoDeAgotadoEnTodas, textosDeDisponibilidadEnSucursal } from "@/config/tienda";
import { productoDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../../../_componentes/ui/button";
import { BotonAgregarAlCarrito } from "../../../_componentes/tienda/carrito/boton-agregar";
import { EtiquetaDeDisponibilidad, FotoDelProducto } from "../../../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

const tituloDeBloque = "text-[21px] leading-[1.2] font-bold tracking-[-0.02em]";
const listaAgrupada = "divide-y divide-black/10 overflow-hidden rounded-[22px] bg-muted";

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
        className="inline-flex min-h-11 items-center gap-1 text-sm text-(--marca-enlace) hover:underline"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        {producto.categoria.nombre}
      </Link>
      <div className="mt-2 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-16">
        <div className="lg:sticky lg:top-20">
          <div className="mx-auto w-full max-w-[620px]">
            <FotoDelProducto nombre={producto.nombre} icono={producto.icono} foto={producto.foto} />
          </div>
        </div>
        <div className="grid content-start gap-9">
          <div>
            <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.028em] lg:text-5xl lg:leading-[1.08]">{producto.nombre}</h1>
            <p className="mt-2 text-[21px] tabular-nums lg:text-2xl">{producto.precio}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <EtiquetaDeDisponibilidad disponibilidad={producto.disponibilidad} />
              {producto.disponibilidad === "agotado" ? <span className="text-sm text-muted-foreground">{textoDeAgotadoEnTodas}</span> : null}
            </div>
          </div>

          {producto.datos.length === 0 ? null : (
            <ul aria-label="Datos del producto" className={listaAgrupada}>
              {producto.datos.map((fila) => (
                <li key={fila.etiqueta} className="flex min-h-13 items-center justify-between gap-4 px-5 py-3 text-[15px]">
                  <span>{fila.etiqueta}</span>
                  <span className="text-right text-muted-foreground">{fila.valor}</span>
                </li>
              ))}
            </ul>
          )}

          <div>
            <h2 className={tituloDeBloque}>
              Recógelo. <span className="text-tenue">Elige sucursal.</span>
            </h2>
            <ul aria-label="Dónde lo recoges" className={`mt-4 ${listaAgrupada}`}>
              {producto.sucursales.map((sucursal) => (
                <li key={sucursal.id} className="flex min-h-[68px] items-center justify-between gap-4 px-5 py-3">
                  <span className="min-w-0">
                    <b className="block text-base font-semibold">{sucursal.nombre}</b>
                    {sucursal.horario === null ? null : <span className="block text-[13px] text-muted-foreground">{sucursal.horario}</span>}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-2 text-[13px]">
                    <span aria-hidden="true" className={`size-2 rounded-full ${sucursal.disponible > 0 ? "bg-emerald-600" : "bg-zinc-300"}`} />
                    {sucursal.disponible > 0 ? textosDeDisponibilidadEnSucursal.hay : textosDeDisponibilidadEnSucursal.noHay}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {producto.whatsapp === null ? null : (
            <a href={producto.whatsapp} target="_blank" rel="noopener noreferrer" className={`${buttonVariants({ size: "lg", variant: "secondary" })} w-full lg:w-fit`}>
              <MessageCircle aria-hidden="true" className="size-4" />
              Preguntar por WhatsApp
            </a>
          )}

          <div className="sticky bottom-14 z-10 -mx-4 flex items-start justify-between gap-4 bg-white/85 px-4 pt-3 pb-1 shadow-[0_-0.5px_0_rgb(0_0_0/0.12)] backdrop-blur-xl lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            <p className="pt-1 text-[21px] font-bold tracking-[-0.02em] tabular-nums lg:hidden">{producto.precio}</p>
            <BotonAgregarAlCarrito
              productoId={producto.id}
              nombre={producto.nombre}
              precioCentavos={producto.precioCentavos}
              porUnidad={producto.tipo === "unidad"}
              agotado={producto.disponibilidad === "agotado"}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
