import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clientesDelPanel } from "@/servidor/acciones/clientes";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TituloDePagina, Tarjeta } from "../_componentes/panel/piezas";
import { paleta } from "../_componentes/paleta";
import { BuscadorDeClientes } from "./buscador-de-clientes";

export const dynamic = "force-dynamic";

const maximoDeFilas = 200;

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

function Pendientes({ cantidad }: { readonly cantidad: number }) {
  return cantidad === 0 ? (
    <span className="text-muted-foreground">Ninguno</span>
  ) : (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${paleta.aviso}`}>{cantidad === 1 ? "1 pendiente" : `${cantidad} pendientes`}</span>
  );
}

export default async function PaginaDeClientes({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const busqueda = (textoDe(consulta.q) ?? "").trim().slice(0, 60);
  const resultado = await clientesDelPanel(busqueda === "" ? {} : { busqueda });
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  const clientes = resultado.ok ? resultado.datos.clientes.slice(0, maximoDeFilas) : [];
  const hayMas = resultado.ok && resultado.datos.clientes.length > maximoDeFilas;
  return (
    <PanelShell activo="pedidos">
      <TituloDePagina titulo="Clientes" texto="Quienes han hecho pedidos, con lo que han comprado. Pulsa uno para ver su historial." />
      {!resultado.ok ? (
        <Tarjeta className="mt-8 py-14 text-center">
          <p className="font-semibold">{resultado.error === "no_autorizado" ? "Tu rol no tiene acceso a los clientes" : "No pudimos cargar los clientes"}</p>
          {resultado.error === "no_autorizado" ? null : (
            <Link href="/clientes" className="mt-4 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground">
              Reintentar
            </Link>
          )}
        </Tarjeta>
      ) : (
        <>
          <div className="mt-7">
            <BuscadorDeClientes inicial={busqueda} />
          </div>
          {clientes.length === 0 ? (
            <Tarjeta className="mt-6 py-14 text-center">
              <p className="font-semibold">{busqueda === "" ? "Aún no hay clientes" : `Nadie coincide con "${busqueda}"`}</p>
              {busqueda === "" ? (
                <p className="mt-1 text-sm text-muted-foreground">Cuando alguien haga un pedido aparecerá aquí.</p>
              ) : (
                <Link href="/clientes" className={`mt-3 inline-flex min-h-11 items-center font-semibold ${paleta.enlace}`}>
                  Quitar búsqueda
                </Link>
              )}
            </Tarjeta>
          ) : (
            <div className="mt-6">
              <p className="mb-3 text-sm text-muted-foreground">
                {busqueda === "" ? `${resultado.datos.total} ${resultado.datos.total === 1 ? "cliente" : "clientes"}` : `${resultado.datos.clientes.length} de ${resultado.datos.total}`}
              </p>
              <Tarjeta className="hidden !p-2 lg:block">
                <table className="w-full border-collapse text-sm" aria-label="Clientes">
                  <thead>
                    <tr className="text-xs text-muted-foreground">
                      <th scope="col" className="px-4 py-3 text-left font-semibold">
                        Cliente
                      </th>
                      <th scope="col" className="px-3 py-3 text-right font-semibold">
                        Total comprado
                      </th>
                      <th scope="col" className="px-3 py-3 text-left font-semibold">
                        Última compra
                      </th>
                      <th scope="col" className="px-3 py-3 text-left font-semibold">
                        Pedidos pendientes
                      </th>
                      <th scope="col" className="w-10">
                        <span className="sr-only">Ver ficha</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientes.map((cliente) => (
                      <tr key={cliente.clave} className="relative border-t border-border transition-colors hover:bg-muted/60">
                        <td className="px-4 py-3.5">
                          <Link href={`/clientes/${cliente.clave}`} className="font-semibold after:absolute after:inset-0 after:content-['']">
                            {cliente.nombre}
                          </Link>
                          <small className="block text-xs text-muted-foreground tabular-nums">{cliente.telefono ?? "Sin teléfono"}</small>
                        </td>
                        <td className="px-3 py-3.5 text-right font-bold tabular-nums">{cliente.totalComprado}</td>
                        <td className="px-3 py-3.5 text-muted-foreground">{cliente.ultimaCompra ?? "Aún no compra"}</td>
                        <td className="px-3 py-3.5">
                          <Pendientes cantidad={cliente.pendientes} />
                        </td>
                        <td className="pr-3 text-muted-foreground">
                          <ChevronRight aria-hidden="true" className="size-4" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Tarjeta>

              <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:hidden" aria-label="Clientes">
                {clientes.map((cliente) => (
                  <li key={cliente.clave}>
                    <Link href={`/clientes/${cliente.clave}`} className="block rounded-xl border border-border bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{cliente.nombre}</p>
                          <p className="truncate text-xs text-muted-foreground tabular-nums">{cliente.telefono ?? "Sin teléfono"}</p>
                        </div>
                        <b className="text-lg tabular-nums">{cliente.totalComprado}</b>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-2 text-xs text-muted-foreground">
                        <span>{cliente.ultimaCompra === null ? "Aún no compra" : `Última compra: ${cliente.ultimaCompra}`}</span>
                        <Pendientes cantidad={cliente.pendientes} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              {hayMas ? <p className="mt-4 text-center text-sm text-muted-foreground">Se muestran los {maximoDeFilas} con actividad más reciente. Busca para encontrar a otro.</p> : null}
            </div>
          )}
        </>
      )}
    </PanelShell>
  );
}
