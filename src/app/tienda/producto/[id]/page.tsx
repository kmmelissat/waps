import { BadgeCheck, ChevronDown, ChevronRight, CreditCard, MapPin, MessageCircle, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { textoDeAgotadoEnTodas, textosDeDisponibilidadEnSucursal, textosDeLaFicha as textos } from "@/config/tienda";
import { fotosDelColor } from "@/dominio/ficha-de-producto";
import { productoDeLaTienda } from "@/servidor/acciones/tienda";
import { buttonVariants } from "../../../_componentes/ui/button";
import { BotonCompartir } from "../../../_componentes/tienda/boton-compartir";
import { BotonAgregarAlCarrito } from "../../../_componentes/tienda/carrito/boton-agregar";
import { SelectorDeColores } from "../../../_componentes/tienda/selector-de-colores";
import { FilaDeProductos } from "../../../_componentes/tienda/colecciones";
import { GaleriaDelProducto } from "../../../_componentes/tienda/galeria-del-producto";
import { EtiquetaDeDisponibilidad } from "../../../_componentes/tienda/tarjeta-de-producto";

export const dynamic = "force-dynamic";

const tituloDeBloque = "text-[20px] leading-[1.2] font-bold tracking-[-0.02em]";
const listaAgrupada = "divide-y divide-black/6 overflow-hidden rounded-[22px] bg-(--tienda-lienzo)";
const iconosDeConfianza = [ShieldCheck, CreditCard, Store, BadgeCheck] as const;

function Muestra({ tono }: { readonly tono: string | null }) {
  if (tono === null) return null;
  return <span aria-hidden="true" style={{ backgroundColor: tono }} className="size-3.5 shrink-0 rounded-full ring-1 ring-black/15" />;
}

export default async function FichaDeProducto({
  params,
  searchParams,
}: {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<{ readonly color?: string | string[] }>;
}) {
  const { id } = await params;
  const { color: colorPedido } = await searchParams;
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
  const pedido = (typeof colorPedido === "string" ? colorPedido : "").toLowerCase();
  const colorElegido = producto.colores.find((color) => color.nombre.toLowerCase() === pedido) ?? producto.colores[0] ?? null;
  const fotosVisibles = fotosDelColor(producto.galeria, colorElegido?.nombre ?? null).map((foto) => foto.src);
  const hayVersionesConCapacidad = producto.versiones.length > 0 && producto.versiones.every((version) => version.capacidad !== null);
  const estado = ["Brand new", "Like new"].filter((etiqueta) => producto.etiquetas.includes(etiqueta));
  const confianza = [...producto.confianza, ...(producto.garantia === null ? [] : [{ titulo: producto.garantia.titulo, texto: producto.garantia.texto }])].slice(0, 4);
  const yaListadas = new Set(producto.datos.map((fila) => fila.etiqueta.toLowerCase()));
  const detalles = [
    ...(producto.marca === null || yaListadas.has("marca") ? [] : [{ etiqueta: "Marca", valor: producto.marca }]),
    ...(producto.color === null || yaListadas.has("color") ? [] : [{ etiqueta: "Color", valor: producto.color }]),
    ...(estado.length === 0 ? [] : [{ etiqueta: "Estado", valor: estado.join(" y ") }]),
    ...producto.datos,
    { etiqueta: "Código", valor: producto.sku },
  ];
  return (
    <section>
      <nav aria-label="Ruta" className="flex min-h-11 flex-wrap items-center gap-1 text-[13px] text-muted-foreground">
        <Link href="/tienda" className="rounded-md hover:text-foreground hover:underline">
          Inicio
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <Link href={`/tienda/categoria/${producto.categoria.codigo}`} className="rounded-md font-medium text-(--marca-enlace) hover:underline">
          {producto.categoria.nombre}
        </Link>
        <ChevronRight aria-hidden="true" className="size-3.5" />
        <span aria-current="page" className="truncate text-foreground/70">
          {producto.nombre}
        </span>
      </nav>

      <div className="mt-2 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-14">
        <div className="lg:sticky lg:top-24">
          <div className="mx-auto w-full max-w-[640px]">
            <GaleriaDelProducto key={colorElegido?.nombre ?? "general"} nombre={producto.nombre} icono={producto.icono} fotos={fotosVisibles} />
          </div>
        </div>

        <div className="grid content-start gap-8 lg:gap-7">
          <div className="lg:order-1">
            {producto.marca === null ? null : <p className="text-[14px] font-semibold text-(--tienda-marca-texto)">{producto.marca}</p>}
            <h1 className="mt-1 text-[30px] leading-[1.1] font-bold tracking-[-0.03em] lg:text-[40px] lg:leading-[1.06]">{producto.nombre}</h1>
            {estado.length === 0 && producto.color === null ? null : (
              <ul aria-label="Resumen" className="mt-3 flex flex-wrap items-center gap-2">
                {estado.map((etiqueta) => (
                  <li key={etiqueta} className="inline-flex items-center rounded-full bg-(--tienda-marca-suave) px-3 py-1 text-[13px] font-semibold text-(--tienda-marca-hondo)">
                    {etiqueta}
                  </li>
                ))}
                {producto.color === null ? null : (
                  <li className="inline-flex items-center gap-2 rounded-full bg-(--tienda-lienzo) px-3 py-1 text-[13px] font-semibold">
                    <Muestra tono={producto.colorHex} />
                    {producto.color}
                  </li>
                )}
              </ul>
            )}
            <p className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[34px] leading-none font-bold tracking-[-0.03em] tabular-nums lg:text-[40px]">{producto.precio}</span>
              {producto.precioAnterior === null ? null : (
                <s className="text-[17px] text-muted-foreground tabular-nums">
                  <span className="sr-only">Antes </span>
                  {producto.precioAnterior}
                </s>
              )}
              {producto.ahorro === null ? null : <span className="rounded-full bg-(--marca-acento) px-2.5 py-1 text-[13px] leading-none font-semibold">Ahorras {producto.ahorro}</span>}
            </p>
            {producto.cuota === null ? null : (
              <p className="mt-2 text-[15px] text-foreground/75">
                O paga en <b className="font-semibold text-(--tienda-marca-texto)">{producto.cuota}</b> con tarjeta.
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <EtiquetaDeDisponibilidad disponibilidad={producto.disponibilidad} />
              {producto.disponibilidad === "agotado" ? <span className="text-sm text-muted-foreground">{textoDeAgotadoEnTodas}</span> : null}
            </div>
          </div>

          {producto.versiones.length === 0 ? null : (
            <div className="lg:order-2">
              <h2 className={tituloDeBloque}>{hayVersionesConCapacidad ? textos.capacidad : textos.version}</h2>
              <ul aria-label="Versiones" className="mt-3 flex flex-wrap gap-2.5">
                {producto.versiones.map((version) => (
                  <li key={version.id}>
                    <Link
                      href={`/tienda/producto/${version.id}`}
                      aria-current={version.actual ? "true" : undefined}
                      className={`flex min-h-[76px] min-w-[132px] flex-col justify-center gap-0.5 rounded-2xl px-4 py-3 ring-2 transition-[background-color,box-shadow] duration-200 outline-none focus-visible:ring-ring aria-[current=true]:bg-white aria-[current=true]:ring-(--tienda-marca-texto) ${
                        version.actual ? "bg-white" : "bg-(--tienda-lienzo) ring-transparent hover:bg-(--tienda-marca-suave)"
                      } ${version.disponible ? "" : "opacity-60"}`}
                    >
                      <span className="text-[15px] font-semibold">{version.capacidad ?? version.color ?? "Estándar"}</span>
                      {version.color === null || version.capacidad === null ? null : (
                        <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                          <Muestra tono={version.colorHex} />
                          {version.color}
                        </span>
                      )}
                      <span className="text-[14px] tabular-nums">{version.disponible ? version.precio : "Agotado"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {colorElegido === null ? null : (
            <div className="lg:order-2">
              <SelectorDeColores productoId={producto.id} colores={producto.colores} elegido={colorElegido.nombre} />
            </div>
          )}

          <div className="sticky bottom-14 z-10 -mx-4 flex items-start justify-between gap-4 bg-white/90 px-4 pt-3 pb-1 shadow-[0_-0.5px_0_rgb(0_0_0/0.1)] backdrop-blur-xl lg:static lg:order-3 lg:mx-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            <p className="pt-1 text-[21px] font-bold tracking-[-0.02em] tabular-nums lg:hidden">{producto.precio}</p>
            <BotonAgregarAlCarrito
              productoId={producto.id}
              nombre={producto.nombre}
              precioCentavos={producto.precioCentavos}
              porUnidad={producto.tipo === "unidad"}
              agotado={producto.disponibilidad === "agotado"}
            />
          </div>

          <div className={`grid gap-3 lg:order-4 ${producto.whatsapp === null ? "" : "sm:grid-cols-2"}`}>
            {producto.whatsapp === null ? null : (
              <a
                href={producto.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className={`${buttonVariants({ size: "lg", variant: "secondary" })} w-full gap-2 bg-(--tienda-lienzo) hover:bg-(--tienda-marca-suave)`}
              >
                <MessageCircle aria-hidden="true" className="size-4" />
                {textos.meInteresa}
              </a>
            )}
            <BotonCompartir titulo={producto.nombre} />
          </div>

          {confianza.length === 0 ? null : (
            <ul aria-label="Compra con confianza" className="grid gap-4 rounded-[22px] bg-(--tienda-marca-suave) p-5 lg:order-5">
              {confianza.map((punto, posicion) => {
                const Icono = iconosDeConfianza[posicion % iconosDeConfianza.length] ?? ShieldCheck;
                return (
                  <li key={punto.titulo} className="flex items-start gap-3.5">
                    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-(--tienda-marca-texto)">
                      <Icono className="size-5" strokeWidth={1.7} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-[15px] leading-[1.3] font-semibold">{punto.titulo}</h2>
                      <p className="mt-0.5 text-[14px] leading-[1.4] text-foreground/70">{punto.texto}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="lg:order-6">
            <h2 className={tituloDeBloque}>
              Recógelo. <span className="text-tenue">Elige sucursal.</span>
            </h2>
            <ul aria-label="Dónde lo recoges" className={`mt-4 ${listaAgrupada}`}>
              {producto.sucursales.map((sucursal) => (
                <li key={sucursal.id} className="flex min-h-16 items-center justify-between gap-4 px-5 py-3">
                  <span className="flex min-w-0 items-start gap-3">
                    <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0">
                      <b className="block text-base font-semibold">{sucursal.nombre}</b>
                      {sucursal.direccion === null ? null : <span className="block text-sm text-muted-foreground">{sucursal.direccion}</span>}
                      {sucursal.horario === null ? null : <span className="block text-sm text-muted-foreground">{sucursal.horario}</span>}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-2 text-sm">
                    <span aria-hidden="true" className={`size-2 rounded-full ${sucursal.disponible > 0 ? "bg-emerald-600" : "bg-zinc-300"}`} />
                    {sucursal.disponible > 0 ? textosDeDisponibilidadEnSucursal.hay : textosDeDisponibilidadEnSucursal.noHay}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:order-7">
            <h2 className={tituloDeBloque}>Detalles</h2>
            <ul aria-label="Datos del producto" className={`mt-4 ${listaAgrupada}`}>
              {detalles.map((fila) => (
                <li key={fila.etiqueta} className="flex min-h-12 items-center justify-between gap-4 px-5 py-3 text-[15px]">
                  <span>{fila.etiqueta}</span>
                  <span className="text-right text-muted-foreground">{fila.valor}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {producto.especificaciones.length === 0 ? null : (
        <div className="mt-12 lg:mt-16">
          <h2 className={tituloDeBloque}>{textos.vistaRapida}</h2>
          <ul aria-label={textos.vistaRapida} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {producto.especificaciones.map((fila) => (
              <li key={fila.etiqueta} className="rounded-[18px] bg-(--tienda-lienzo) px-5 py-4">
                <p className="text-[12px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">{fila.etiqueta}</p>
                <p className="mt-1 text-[16px] leading-[1.3] font-semibold">{fila.valor}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-muted-foreground">{textos.datosDelFabricante}</p>
        </div>
      )}

      {producto.descripcion === null ? null : (
        <div className="mt-12 max-w-3xl lg:mt-16">
          <h2 className={tituloDeBloque}>{textos.descripcion}</h2>
          <p className="mt-3 text-[16px] leading-[1.55] whitespace-pre-line text-foreground/80">{producto.descripcion}</p>
        </div>
      )}

      {producto.cuotas.length === 0 ? null : (
        <details className="group mt-8 max-w-3xl rounded-[22px] bg-(--tienda-lienzo) lg:mt-12">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-[22px] px-5 py-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/60 [&::-webkit-details-marker]:hidden">
            <span className="flex min-w-0 items-center gap-3 text-[16px] font-semibold">
              <CreditCard aria-hidden="true" className="size-5 shrink-0 text-(--tienda-marca-texto)" />
              {textos.cuotasConTarjeta}
            </span>
            <span className="flex shrink-0 items-center gap-2 text-[14px] font-semibold text-(--tienda-marca-texto)">
              <span className="hidden sm:inline">desde {producto.cuotas.at(-1)?.monto}/mes</span>
              <ChevronDown aria-hidden="true" className="size-5 transition-transform duration-200 group-open:rotate-180" />
            </span>
          </summary>
          <div className="px-5 pb-5">
            <p className="text-[14px] text-muted-foreground">{textos.cuotasSinInteres}</p>
            <table className="mt-3 w-full text-left text-[15px] tabular-nums">
              <thead>
                <tr className="text-[12px] tracking-[0.08em] text-muted-foreground uppercase">
                  <th scope="col" className="py-2 font-semibold">
                    {textos.cuotasColumnas.cuotas}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {textos.cuotasColumnas.monto}
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    {textos.cuotasColumnas.total}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {producto.cuotas.map((opcion) => (
                  <tr key={opcion.cantidad} className="min-h-11">
                    <th scope="row" className="py-3 font-semibold">
                      {opcion.cantidad}
                    </th>
                    <td className="py-3">{opcion.monto}</td>
                    <td className="py-3 text-right text-muted-foreground">{opcion.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {producto.relacionados.length === 0 ? null : (
        <div className="mt-16 lg:mt-24">
          <FilaDeProductos
            titulo={textos.parecidos}
            enlace={`/tienda/categoria/${producto.categoria.codigo}`}
            total={producto.relacionados.length}
            productos={producto.relacionados}
          />
        </div>
      )}
    </section>
  );
}
