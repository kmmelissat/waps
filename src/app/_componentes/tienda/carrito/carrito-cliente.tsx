"use client";
import { Minus, Plus } from "lucide-react";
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
      <div className="mt-10 rounded-xl border border-border p-10 text-center">
        <p className="font-semibold">Tu carrito está vacío</p>
        <Link href="/tienda/categorias" className={`${buttonVariants({ size: "lg" })} mt-4`}>
          Ver categorías
        </Link>
      </div>
    );
  }
  if (fallo) {
    return (
      <div className="mt-10 rounded-xl border border-border p-8 text-center">
        <p className="font-semibold">No pudimos revisar tu carrito</p>
        <Button size="lg" className="mt-4" onClick={() => { setIntento((n) => n + 1); }}>
          Reintentar
        </Button>
      </div>
    );
  }
  if (revision === null) {
    return <p aria-busy="true" className="mt-10 text-muted-foreground">Revisando tu carrito…</p>;
  }

  const todoBien = revision.lineas.every((linea) => linea.estado === "ok");
  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px] lg:items-start lg:gap-16">
      <ul aria-label="Productos del carrito" className="divide-y divide-black/5 border-y border-black/5">
        {revision.lineas.map((linea) => {
          const guardada = carrito.lineas.find((g) => g.productoId === linea.productoId);
          const nombre = linea.nombre ?? guardada?.nombre ?? "Producto";
          return (
            <li key={linea.productoId} className="grid gap-3 py-5">
              <div className="flex items-start gap-4">
                <IconoDeCategoria icono={linea.icono ?? undefined} tamano="lg" />
                <div className="min-w-0 flex-1">
                  {linea.estado === "no_disponible" ? (
                    <b className="block font-semibold">{nombre}</b>
                  ) : (
                    <Link href={`/tienda/producto/${linea.productoId}`} className="flex min-h-11 items-center font-semibold hover:underline">
                      {nombre}
                    </Link>
                  )}
                  {linea.precio === null ? null : <span className="text-sm text-muted-foreground tabular-nums">{linea.precio}</span>}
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
                {linea.subtotal === null ? null : <b className="font-semibold tabular-nums">{linea.subtotal}</b>}
              </div>
              <div className="flex items-center justify-between gap-3">
                {linea.tipo === "cantidad" && linea.estado !== "no_disponible" ? (
                  <div className="flex items-center gap-1" role="group" aria-label={`Cantidad de ${nombre}`}>
                    <Button
                      variant="outline"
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
                      variant="outline"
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
                <Button variant="ghost" aria-label={`Quitar ${nombre}`} onClick={() => { quitarDelCarrito(linea.productoId); }}>
                  Quitar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <aside aria-label="Resumen" className="grid gap-6 lg:sticky lg:top-24">
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-lg font-semibold">Cómo lo recibes</legend>
          {modalidades.map((modalidad) => (
            <label key={modalidad} className="relative flex min-h-12 items-center gap-3 rounded-xl border border-border px-4 has-checked:border-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              <input
                type="radio"
                name="modalidad"
                value={modalidad}
                checked={carrito.modalidad === modalidad}
                onChange={() => { fijarModalidad(modalidad); }}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0"
              />
              <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full border border-foreground/40 peer-checked:border-foreground peer-checked:after:size-2.5 peer-checked:after:rounded-full peer-checked:after:bg-foreground" />
              <span className="text-sm font-semibold">{textosDeModalidad[modalidad]}</span>
            </label>
          ))}
        </fieldset>

        <div className="flex items-baseline justify-between">
          <span className="text-base font-semibold">Total</span>
          <b data-testid="total" className="text-2xl font-semibold tabular-nums">
            {revision.total}
          </b>
        </div>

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
      </aside>
    </div>
  );
}
