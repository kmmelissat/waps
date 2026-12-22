"use client";
import { ChevronRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { pedidosDelPanel } from "@/servidor/acciones/panel";
import { InsigniaDeEstado, Tarjeta } from "../_componentes/panel/piezas";
import { paleta } from "../_componentes/paleta";

interface Pedido {
  readonly id: string;
  readonly codigo: string;
  readonly cliente: string;
  readonly sucursal: string;
  readonly total: string;
  readonly productos: string;
  readonly estado: string;
  readonly etiqueta: string;
  readonly plazo: string;
}

interface Parte {
  readonly pedidos: readonly Pedido[];
  readonly siguiente: string | null;
}

export function ListaDePedidos({
  inicial,
  estado,
  sucursalId,
  busqueda,
  vacio,
  quitarBusqueda,
  verSucursal,
}: {
  readonly inicial: Parte;
  readonly estado: string | null;
  readonly sucursalId: string | null;
  readonly busqueda: string;
  readonly vacio: string;
  readonly quitarBusqueda: string | null;
  readonly verSucursal: boolean;
}) {
  const [pedidos, setPedidos] = useState<readonly Pedido[]>(inicial.pedidos);
  const [siguiente, setSiguiente] = useState<string | null>(inicial.siguiente);
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);

  async function verMas() {
    setCargando(true);
    setFallo(false);
    try {
      const respuesta = await pedidosDelPanel({
        ...(estado === null ? {} : { estado }),
        ...(sucursalId === null ? {} : { sucursalId }),
        ...(busqueda === "" ? {} : { busqueda }),
        despuesDe: siguiente,
      });
      if (respuesta.ok) {
        setPedidos((anteriores) => [...anteriores, ...respuesta.datos.pedidos]);
        setSiguiente(respuesta.datos.siguiente);
      } else {
        setFallo(true);
      }
    } catch {
      setFallo(true);
    } finally {
      setCargando(false);
    }
  }

  if (pedidos.length === 0) {
    return (
      <Tarjeta className="mt-6 py-14 text-center">
        <p className="font-semibold">{vacio}</p>
        {quitarBusqueda === null ? (
          <p className="mt-1 text-sm text-muted-foreground">Cuando haya pedidos aparecerán aquí.</p>
        ) : (
          <Link href={quitarBusqueda} className={`mt-3 inline-flex min-h-11 items-center font-semibold ${paleta.enlace}`}>
            Quitar búsqueda
          </Link>
        )}
      </Tarjeta>
    );
  }
  return (
    <div className="mt-6">
      <Tarjeta className="hidden !p-2 lg:block">
        <table className="w-full border-collapse text-sm" aria-label="Pedidos">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className="px-4 py-3 text-left font-semibold">
                Pedido
              </th>
              <th scope="col" className="px-3 py-3 text-left font-semibold">
                Cliente
              </th>
              {verSucursal ? (
                <th scope="col" className="px-3 py-3 text-left font-semibold">
                  Sucursal
                </th>
              ) : null}
              <th scope="col" className="px-3 py-3 text-left font-semibold">
                Estado
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Total
              </th>
              <th scope="col" className="w-10">
                <span className="sr-only">Ver detalle</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map((pedido) => (
              <tr key={pedido.id} className="relative border-t border-border transition-colors hover:bg-muted/60">
                <td className="px-4 py-3.5">
                  <Link href={`/pedidos/${pedido.id}`} className="font-semibold after:absolute after:inset-0 after:content-['']">
                    {pedido.codigo}
                  </Link>
                  <small className="block text-xs text-muted-foreground">{pedido.plazo}</small>
                </td>
                <td className="px-3 py-3.5">
                  {pedido.cliente}
                  <small className="block max-w-[28ch] truncate text-xs text-muted-foreground">{pedido.productos}</small>
                </td>
                {verSucursal ? <td className="px-3 py-3.5 text-muted-foreground">{pedido.sucursal}</td> : null}
                <td className="px-3 py-3.5">
                  <InsigniaDeEstado estado={pedido.estado} etiqueta={pedido.etiqueta} />
                </td>
                <td className="px-3 py-3.5 text-right font-bold tabular-nums">{pedido.total}</td>
                <td className="pr-3 text-muted-foreground">
                  <ChevronRight aria-hidden="true" className="size-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tarjeta>

      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:hidden" aria-label="Pedidos">
        {pedidos.map((pedido) => (
          <li key={pedido.id}>
            <Link href={`/pedidos/${pedido.id}`} className="block rounded-xl border border-border bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <b className="text-sm">{pedido.codigo}</b>
                <InsigniaDeEstado estado={pedido.estado} etiqueta={pedido.etiqueta} />
              </div>
              <div className="mt-2 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{pedido.cliente}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {pedido.productos}
                  </p>
                  {verSucursal ? <p className="truncate text-xs text-muted-foreground">{pedido.sucursal}</p> : null}
                </div>
                <b className="text-lg tabular-nums">{pedido.total}</b>
              </div>
              <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">{pedido.plazo}</p>
            </Link>
          </li>
        ))}
      </ul>

      {siguiente === null ? null : (
        <div className="mt-6 flex flex-col items-center gap-3">
          {fallo ? (
            <p role="alert" className="text-sm text-muted-foreground">
              No pudimos cargar más
            </p>
          ) : null}
          <button
            type="button"
            disabled={cargando}
            onClick={() => void verMas()}
            className="inline-flex h-12 min-w-40 items-center justify-center gap-2 rounded-xl border border-border bg-white px-6 font-semibold transition-colors hover:bg-muted disabled:opacity-60"
          >
            {cargando ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
            {fallo ? "Reintentar" : "Ver más"}
          </button>
        </div>
      )}
    </div>
  );
}
