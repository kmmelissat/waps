"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { textosDeProducto as textos } from "@/config/textos-de-producto";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { MiniaturaDeProducto, Tarjeta } from "../../_componentes/panel/piezas";
import { buttonVariants } from "../../_componentes/ui/button";

interface Producto {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly precioCentavos: number;
  readonly activo: boolean;
  readonly foto: string | null;
}

export function ListaDeProductos({ productos }: { readonly productos: readonly Producto[] }) {
  const [busqueda, setBusqueda] = useState("");
  const texto = busqueda.trim().toLowerCase();
  const visibles = productos.filter((p) => texto === "" || `${p.nombre} ${p.sku} ${p.categoria}`.toLowerCase().includes(texto));

  return (
    <div>
      <label className="relative mt-5 block max-w-md">
        <span className="sr-only">{textos.buscar}</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => {
            setBusqueda(e.target.value);
          }}
          placeholder={textos.buscar}
          className="h-12 w-full rounded-xl border border-border bg-white pr-4 pl-12 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </label>
      <p className="mt-5 mb-3 text-sm text-muted-foreground" aria-live="polite">
        {visibles.length} {visibles.length === 1 ? "producto" : "productos"}
      </p>
      {visibles.length === 0 ? (
        <Tarjeta className="py-14 text-center font-semibold">{productos.length === 0 ? textos.vacio : textos.sinCoincidencias}</Tarjeta>
      ) : (
        <ul className="grid gap-2">
          {visibles.map((p) => (
            <li key={p.id}>
              <Tarjeta className="flex flex-wrap items-center justify-between gap-3 p-4!">
                <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                  <MiniaturaDeProducto foto={p.foto} icono={undefined} nombre={p.nombre} />
                  <div className="min-w-0">
                    <b className="block truncate text-sm font-semibold">{p.nombre}</b>
                    <small className="text-xs text-muted-foreground">
                      {p.sku} · {p.categoria}
                    </small>
                  </div>
                </div>
                <span className="text-sm font-semibold tabular-nums">{formatearUsd(centavos(p.precioCentavos))}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${p.activo ? "bg-muted" : "bg-muted text-muted-foreground"}`}>
                  {p.activo ? textos.activo : textos.desactivado}
                </span>
                <Link href={`/inventario/productos/${p.id}`} className={buttonVariants({ variant: "outline" })}>
                  {textos.editar}
                  <span className="sr-only"> {p.nombre}</span>
                </Link>
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
