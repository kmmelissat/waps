import { ArrowLeftRight, ChevronRight, Clock, MapPin, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resumenDelPanel } from "@/servidor/acciones/panel";
import { quienSoy } from "@/servidor/acciones/sesion";
import { PanelShell } from "./_componentes/panel/panel-shell";
import { paleta } from "./_componentes/paleta";
import { InsigniaDeEstado, Tarjeta, TituloDePagina } from "./_componentes/panel/piezas";

export const dynamic = "force-dynamic";

const fechaDeHoy = () =>
  new Intl.DateTimeFormat("es-SV", { weekday: "long", day: "numeric", month: "long", timeZone: "America/El_Salvador" })
    .format(new Date())
    .replace(/^./, (letra) => letra.toUpperCase());

function Cifra({ etiqueta, valor, nota }: { readonly etiqueta: string; readonly valor: string | number; readonly nota: string }) {
  return (
    <Tarjeta className="flex flex-col justify-between gap-3 !p-4 md:!p-5">
      <p className="text-sm font-semibold text-muted-foreground">{etiqueta}</p>
      <div>
        <p className="text-lg font-bold tracking-tight tabular-nums">{valor}</p>
        <p className="mt-1.5 text-xs text-muted-foreground">{nota}</p>
      </div>
    </Tarjeta>
  );
}

function Encabezado({
  titulo,
  subtitulo,
  enlace,
  idDelTitulo,
}: {
  readonly titulo: string;
  readonly subtitulo: string;
  readonly enlace?: { readonly texto: string; readonly ruta: string };
  readonly idDelTitulo?: string;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 id={idDelTitulo} className="text-xl font-bold tracking-tight">
          {titulo}
        </h2>
        <p className="text-sm text-muted-foreground">{subtitulo}</p>
      </div>
      {enlace === undefined ? null : (
        <Link href={enlace.ruta} className={`inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold ${paleta.enlace}`}>
          {enlace.texto}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}

export default async function PaginaDeResumen() {
  const [resultado, yo] = await Promise.all([resumenDelPanel({}), quienSoy({})]);
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  const nombre = yo.ok ? (yo.datos.nombre.split(" ")[0] ?? "") : "";
  if (!resultado.ok) {
    return (
      <PanelShell activo="resumen">
        <TituloDePagina sobre={fechaDeHoy()} titulo="Resumen" />
        <p className="mt-6 rounded-xl bg-white p-4 text-muted-foreground">Tu rol no tiene acceso al panel.</p>
      </PanelShell>
    );
  }
  const r = resultado.datos;
  return (
    <PanelShell activo="resumen">
      <TituloDePagina sobre={fechaDeHoy()} titulo="Resumen" texto={`${nombre === "" ? "Hola" : `Hola, ${nombre}`}. Así va tu tienda hoy. Datos de prueba, inventados para el demo.`} />

      <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Tarjeta oscura className="flex flex-col">
          <p className="text-sm font-semibold text-white/70">Ventas del mes</p>
          <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{r.ventas.mes}</p>
          <p className="mt-2 text-sm text-white/70">
            {r.ventas.variacion === null
              ? `Sin ventas del ${r.ventas.periodoComparado} para comparar`
              : `${r.ventas.variacion >= 0 ? "+" : ""}${r.ventas.variacion} % frente al ${r.ventas.periodoComparado}`}
          </p>
          <div className="mt-6 flex items-baseline justify-between text-sm">
            <b className="font-semibold">Últimos 7 días</b>
            <span className="text-white/70">{r.ventas.semana}</span>
          </div>
          <ol className="mt-3 flex h-44 items-end gap-2" aria-label="Ventas por día">
            {r.ventas.dias.map((dia) => (
              <li key={dia.dia} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 text-xs text-white/70" title={dia.total}>
                <span className="text-xs font-semibold text-white">{dia.corto}</span>
                <span className={`block w-full max-w-10 rounded-t-xl rounded-b-md ${dia.esHoy ? "bg-primary" : "bg-white/20"}`} style={{ height: `${dia.altura}%` }} />
                {dia.etiqueta}
              </li>
            ))}
          </ol>
        </Tarjeta>

        <div className="grid grid-cols-2 gap-4">
          <Cifra etiqueta="Pedidos por pagar" valor={r.pedidosPorPagar} nota="Reservados sin pagar" />
          <Cifra etiqueta="Valor en inventario" valor={r.valorEnInventario} nota={`A costo · ${r.unidades.toLocaleString("en-US")} unidades`} />
          <Cifra etiqueta="Por agotarse" valor={r.porAgotarse} nota={`Quedan ${r.umbral} o menos`} />
          <Cifra etiqueta="Sin existencias" valor={r.agotados} nota="Productos agotados" />
        </div>
      </div>

      <section className="mt-9" aria-labelledby="que-hacer-hoy">
        <Encabezado titulo="Qué hacer hoy" subtitulo="Lo que conviene atender antes de cerrar el día" idDelTitulo="que-hacer-hoy" />
        <Tarjeta>
          {r.hoy.porVencer.length === 0 && r.hoy.porPagar === 0 && r.hoy.traslados.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">Todo en orden por hoy.</p>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <Clock aria-hidden="true" className={`size-4 ${paleta.iconoDeAlerta}`} />
                  Reservas por vencer
                </h3>
                {r.hoy.porVencer.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">Ninguna vence en las próximas {r.hoy.horasDeAviso} h.</p>
                ) : (
                  <ul className="mt-2" aria-label="Reservas por vencer">
                    {r.hoy.porVencer.map((reserva) => (
                      <li key={reserva.id} className="not-first:border-t not-first:border-border">
                        <Link href={`/pedidos/${reserva.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                          <span className="min-w-0">
                            <b className="block truncate text-sm font-semibold">{reserva.cliente}</b>
                            <span className="text-xs text-muted-foreground">
                              {reserva.codigo} · {reserva.plazo}
                            </span>
                          </span>
                          <b className="shrink-0 text-sm tabular-nums">{reserva.total}</b>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <Wallet aria-hidden="true" className={`size-4 ${paleta.enlace}`} />
                  Pedidos por pagar
                </h3>
                {r.hoy.porPagar === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">No hay pedidos esperando pago.</p>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {r.hoy.porPagar} {r.hoy.porPagar === 1 ? "pedido espera" : "pedidos esperan"} el pago del cliente.
                    </p>
                    <Link href="/pedidos?estado=por-pagar" className={`mt-2 inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold ${paleta.enlace}`}>
                      Ver pedidos por pagar
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </Link>
                  </>
                )}
              </div>
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold">
                  <ArrowLeftRight aria-hidden="true" className={`size-4 ${paleta.iconoDeTraslado}`} />
                  Traslados sugeridos
                </h3>
                {r.hoy.traslados.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">Ninguna sucursal se quedó sin lo que otra tiene de sobra.</p>
                ) : (
                  <ul className="mt-2 grid gap-2.5" aria-label="Traslados sugeridos">
                    {r.hoy.traslados.map((traslado) => (
                      <li key={traslado.sku} className="text-sm leading-snug">
                        {traslado.texto}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Tarjeta>
      </section>

      <div className="mt-9 grid grid-cols-[minmax(0,1fr)] gap-9 lg:grid-cols-[1.25fr_1fr]">
        <section>
          <Encabezado titulo="Pedidos recientes" subtitulo="Los más nuevos primero" enlace={{ texto: "Ver todos", ruta: "/pedidos" }} />
          {r.recientes.length === 0 ? (
            <p className="rounded-xl bg-white p-4 text-muted-foreground">Aún no hay pedidos.</p>
          ) : (
            <Tarjeta className="!p-2">
              <ul aria-label="Pedidos recientes">
                {r.recientes.map((pedido) => (
                  <li key={pedido.id} className="[&:not(:first-child)]:border-t [&:not(:first-child)]:border-border">
                    <Link href={`/pedidos/${pedido.id}`} className="flex min-h-16 items-center justify-between gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{pedido.cliente}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {pedido.codigo} · {pedido.sucursal} · {pedido.detalle}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <b className="tabular-nums">{pedido.total}</b>
                        <InsigniaDeEstado estado={pedido.estado} etiqueta={pedido.etiqueta} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </section>

        <section>
          <Encabezado titulo="Por reponer" subtitulo="Lo que menos queda entre todas las sucursales" enlace={{ texto: "Inventario", ruta: "/inventario" }} />
          {r.porReponer.length === 0 ? (
            <p className="rounded-xl bg-white p-4 text-muted-foreground">Nada se está agotando.</p>
          ) : (
            <Tarjeta>
              <ul aria-label="Por reponer">
                {r.porReponer.map((producto) => (
                  <li key={producto.sku} className="grid grid-cols-[1fr_auto] gap-x-3 py-3 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-border">
                    <b className="font-semibold">{producto.nombre}</b>
                    <b className="tabular-nums">{producto.disponible === 0 ? "Agotado" : `${producto.disponible} u.`}</b>
                    <span className="text-xs text-muted-foreground">{producto.sku}</span>
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}
        </section>
      </div>

      <section className="mt-9">
        <Encabezado titulo="Sucursales" subtitulo="Unidades disponibles hoy" />
        <ul aria-label="Unidades por sucursal" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {r.porSucursal.map((sucursal) => (
            <li key={sucursal.id}>
              <Tarjeta className="flex h-full flex-col gap-3 !p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{sucursal.nombre}</p>
                    {sucursal.direccion === null ? null : (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                        {sucursal.direccion}
                      </p>
                    )}
                  </div>
                  <b className="text-lg font-bold tabular-nums">{sucursal.unidades}</b>
                </div>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${sucursal.nivel}%` }} />
                </span>
              </Tarjeta>
            </li>
          ))}
        </ul>
      </section>
    </PanelShell>
  );
}
