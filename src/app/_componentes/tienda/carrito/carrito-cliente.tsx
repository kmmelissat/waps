"use client";
import { MapPin, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { textosDeModalidad } from "@/config/tienda";
import { validarCarritoDeLaTienda } from "@/servidor/acciones/tienda";
import { Button, buttonVariants } from "../../ui/button";
import { IconoDeCategoria } from "../../panel/piezas";
import { paleta } from "../../paleta";
import { aceptarPrecio, cambiarCantidad, fijarModalidad, quitarDelCarrito, useCarrito, useMontado, type Modalidad } from "./almacen";

type Revision = Extract<Awaited<ReturnType<typeof validarCarritoDeLaTienda>>, { readonly ok: true }>["datos"];

const modalidades: readonly Modalidad[] = ["recoger", "entrega"];

export function CarritoCliente() {
  const montado = useMontado();
  const carrito = useCarrito();
  const [revision, setRevision] = useState<Revision | null>(null);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const guardadas = carrito.lineas;

  useEffect(() => {
    if (guardadas.length === 0) {
      setRevision(null);
      setFallo(false);
      return;
    }
    let vigente = true;
    void validarCarritoDeLaTienda({
      lineas: guardadas.map((linea) => ({
        productoId: linea.productoId,
        cantidad: linea.cantidad,
        ...(linea.precioVisto === undefined ? {} : { precioVisto: linea.precioVisto }),
      })),
    })
      .then((respuesta) => {
        if (!vigente) return;
        if (respuesta.ok) {
          setRevision(respuesta.datos);
          setFallo(false);
        } else {
          setFallo(true);
        }
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
    };
  }, [guardadas, intento]);

  if (!montado) {
    return <p aria-busy="true" className="mt-10 text-muted-foreground">Cargando tu carrito…</p>;
  }
  if (carrito.lineas.length === 0) {
    return (
      <div className="entrada mt-8 flex flex-col items-center rounded-[28px] bg-(--tienda-lienzo) px-6 py-16 text-center lg:py-24">
        <span aria-hidden="true" className="flex size-20 items-center justify-center rounded-full bg-(--tienda-marca-suave) text-(--tienda-marca-texto)">
          <ShoppingBag className="size-9" strokeWidth={1.4} />
        </span>
        <p className="mt-6 text-[24px] leading-tight font-bold tracking-[-0.02em]">Tu carrito está vacío</p>
        <p className="mt-2 max-w-[32ch] text-[16px] text-muted-foreground">Agrega lo que te guste y lo reservamos en la sucursal que elijas.</p>
        <Link href="/tienda/productos" className={`${buttonVariants({ size: "lg" })} mt-7 px-8`}>
          Ver productos
        </Link>
      </div>
    );
  }
  if (fallo) {
    return (
      <div className="mt-8 rounded-[28px] bg-(--tienda-lienzo) p-10 text-center">
        <p className="text-[20px] font-bold tracking-[-0.02em]">No pudimos revisar tu carrito</p>
        <Button size="lg" className="mt-5" onClick={() => { setIntento((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>
    );
  }
  if (revision === null) {
    return <p aria-busy="true" className="mt-10 text-muted-foreground">Revisando tu carrito…</p>;
  }

  const todoBien = revision.lineas.every((linea) => linea.estado === "ok");
  const totalDeUnidades = revision.lineas.reduce((suma, linea) => (linea.estado === "ok" ? suma + linea.cantidad : suma), 0);
  return (
    <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[1fr_380px] lg:items-start lg:gap-12">
      <ul aria-label="Productos del carrito" className="grid gap-3">
        {revision.lineas.map((linea) => {
          const guardada = carrito.lineas.find((g) => g.productoId === linea.productoId);
          const nombre = linea.nombre ?? guardada?.nombre ?? "Producto";
          return (
            <li key={linea.productoId} className="grid gap-4 rounded-[24px] bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_30px_-16px_rgb(0_0_0/0.18)] lg:p-5">
              <div className="flex items-start gap-4">
                <span aria-hidden="true" className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-[18px] bg-(--tienda-lienzo) lg:size-28">
                  {linea.foto === null ? (
                    <IconoDeCategoria icono={linea.icono ?? undefined} tamano="lg" />
                  ) : (
                    <Image src={linea.foto} alt="" fill sizes="112px" className="object-cover" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  {linea.marca === null ? null : <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{linea.marca}</p>}
                  {linea.estado === "no_disponible" ? (
                    <b className="block font-semibold">{nombre}</b>
                  ) : (
                    <Link href={`/tienda/producto/${linea.productoId}`} className="flex min-h-11 items-center text-[16px] leading-tight font-semibold hover:underline lg:min-h-8">
                      {nombre}
                    </Link>
                  )}
                  {linea.detalle === null ? null : <p className="text-[13px] text-muted-foreground">{linea.detalle}</p>}
                  {linea.precio === null ? null : (
                    <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums">
                      <span className="font-medium">{linea.precio}</span>
                      {linea.precioAnterior === null ? null : (
                        <span className="text-muted-foreground line-through">
                          <span className="sr-only">Antes </span>
                          {linea.precioAnterior}
                        </span>
                      )}
                      {linea.cantidad > 1 ? <span className="text-muted-foreground">c/u</span> : null}
                    </p>
                  )}
                  {linea.estado === "ya_no_hay" ? (
                    <p className="mt-1 text-sm font-semibold text-destructive">
                      Ya no hay{linea.maximo > 0 ? `. Quedan ${linea.maximo} en una sola sucursal.` : "."}
                    </p>
                  ) : null}
                  {linea.estado === "no_disponible" ? <p className="mt-1 text-sm font-semibold text-destructive">Ya no está a la venta</p> : null}
                  {linea.precioCambio === null ? null : (
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                      <span className={`rounded-full px-2.5 py-1 font-semibold ${paleta.aviso}`}>
                        El precio cambió: antes {linea.precioCambio.antes}, ahora {linea.precioCambio.ahora}
                      </span>
                      <Button variant="link" className="h-11 px-0 text-foreground underline" onClick={() => { aceptarPrecio(linea.productoId, linea.precioCambio?.ahoraCentavos ?? 0); }}>
                        Entendido
                      </Button>
                    </p>
                  )}
                </div>
                {linea.subtotal === null ? null : <b className="text-[17px] font-bold tracking-[-0.01em] tabular-nums">{linea.subtotal}</b>}
              </div>
              <div className="flex items-center justify-between gap-3">
                {linea.tipo === "cantidad" && linea.estado !== "no_disponible" ? (
                  <div className="flex items-center gap-1 rounded-full bg-(--tienda-lienzo) p-0.5" role="group" aria-label={`Cantidad de ${nombre}`}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Disminuir cantidad de ${nombre}`}
                      disabled={linea.cantidad <= 1}
                      onClick={() => { cambiarCantidad(linea.productoId, linea.cantidad - 1); }}
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                    <output aria-live="polite" className="inline-flex h-11 min-w-10 items-center justify-center font-semibold tabular-nums">
                      {linea.cantidad}
                    </output>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Aumentar cantidad de ${nombre}`}
                      disabled={linea.cantidad >= linea.maximo}
                      onClick={() => { cambiarCantidad(linea.productoId, linea.cantidad + 1); }}
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <span />
                )}
                <Button variant="ghost" aria-label={`Quitar ${nombre}`} className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => { quitarDelCarrito(linea.productoId); }}>
                  <Trash2 aria-hidden="true" className="size-4" />
                  Quitar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <aside aria-label="Resumen" className="grid gap-5 rounded-[28px] bg-white p-6 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_18px_40px_-20px_rgb(0_0_0/0.22)] lg:sticky lg:top-24 lg:p-7">
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-[17px] font-bold tracking-[-0.01em]">Cómo lo recibes</legend>
          {modalidades.map((modalidad) => (
            <label key={modalidad} className="relative flex min-h-13 items-center gap-3 rounded-2xl bg-white px-4 ring-2 ring-transparent transition-[box-shadow] duration-200 has-checked:ring-(--tienda-marca-texto) has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input
                type="radio"
                name="modalidad"
                value={modalidad}
                checked={carrito.modalidad === modalidad}
                onChange={() => { fijarModalidad(modalidad); }}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
              />
              <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full border border-foreground/30 transition-colors duration-200 peer-checked:border-(--tienda-marca-texto) peer-checked:after:size-2.5 peer-checked:after:rounded-full peer-checked:after:bg-(--tienda-marca-texto)" />
              <span className="text-sm font-semibold">{textosDeModalidad[modalidad]}</span>
            </label>
          ))}
        </fieldset>

        <dl className="grid gap-2 border-t border-black/8 pt-5 text-[15px]">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{totalDeUnidades === 1 ? "1 producto" : `${totalDeUnidades} productos`}</dt>
            <dd className="font-medium tabular-nums">{revision.total}</dd>
          </div>
          {revision.ahorro === null ? null : (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Ya incluye tu ahorro</dt>
              <dd className="rounded-full bg-(--marca-acento) px-2.5 py-0.5 text-[13px] font-semibold text-foreground tabular-nums">{revision.ahorro}</dd>
            </div>
          )}
          {carrito.modalidad === "entrega" ? null : (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Recoger en sucursal</dt>
              <dd className="font-medium text-(--tienda-marca-texto)">Gratis</dd>
            </div>
          )}
          <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-black/8 pt-4">
            <dt className="text-base font-semibold">Total</dt>
            <dd>
              <b data-testid="total" className="text-[32px] leading-none font-bold tracking-[-0.03em] tabular-nums">
                {revision.total}
              </b>
            </dd>
          </div>
          {revision.cuotas === null ? null : (
            <p className="text-right text-[13px] text-muted-foreground">
              o {revision.cuotas.cantidad} cuotas de <span className="font-semibold text-foreground tabular-nums">{revision.cuotas.monto}</span>
            </p>
          )}
        </dl>

        {revision.sucursalesConTodo.length === 0 ? null : (
          <div className="rounded-2xl bg-(--tienda-marca-suave) px-4 py-3 text-[13px]">
            <p className="flex items-center gap-2 font-semibold text-(--tienda-marca-hondo)">
              <MapPin aria-hidden="true" className="size-4" />
              Lo tienes para recoger hoy en
            </p>
            <p className="mt-1 text-foreground/75">{revision.sucursalesConTodo.map((sucursal) => sucursal.nombre).join(" · ")}</p>
          </div>
        )}

        {todoBien && revision.sucursalesConTodo.length === 0 ? (
          <p role="status" className={`rounded-xl px-4 py-3 text-sm font-medium ${paleta.aviso}`}>
            Ninguna sucursal tiene todo esto junto. Quita algo o haz otro pedido por separado.
          </p>
        ) : null}

        {revision.puedeContinuar ? (
          <Link href="/tienda/compra" className={`${buttonVariants({ size: "lg" })} w-full`}>
            Continuar
          </Link>
        ) : (
          <Button size="lg" disabled className="w-full">
            Continuar
          </Button>
        )}
        <Link href="/tienda/productos" className="-mt-2 text-center text-[14px] font-semibold text-(--tienda-marca-texto) hover:underline">
          Seguir comprando
        </Link>
      </aside>
    </div>
  );
}
