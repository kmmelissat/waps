import { ArrowLeftRight, Check, Clock, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { paleta } from "../../paleta";
import { estiloDeBotonDelPanel } from "../boton-del-panel";
import { EncabezadoDeTarjeta, Tarjeta } from "../piezas";
import type { DatosDelResumen } from "./tipos";

function Fila({
  Icono,
  colorDelIcono,
  titulo,
  accion,
  children,
}: {
  readonly Icono: LucideIcon;
  readonly colorDelIcono: string;
  readonly titulo: string;
  readonly accion?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[auto_1fr_auto]">
      <span aria-hidden="true" className={`flex size-10 items-center justify-center rounded-xl bg-relleno ${colorDelIcono}`}>
        <Icono className="size-5" />
      </span>
      <div className="min-w-0">
        <h3 className="font-semibold">{titulo}</h3>
        {children}
      </div>
      {accion === undefined ? null : <div className="col-start-2 sm:col-start-3 sm:row-start-1">{accion}</div>}
    </li>
  );
}

const plural = (cantidad: number, uno: string, varios: string) => `${cantidad} ${cantidad === 1 ? uno : varios}`;

export function QueHacerHoy({ hoy }: { readonly hoy: DatosDelResumen["hoy"] }) {
  const hayReservas = hoy.porVencer.length > 0;
  const hayPagos = hoy.porPagar > 0;
  const hayTraslados = hoy.traslados.length > 0;
  return (
    <section aria-labelledby="que-hacer-hoy">
      <Tarjeta>
        <EncabezadoDeTarjeta titulo="Qué hacer hoy" idDelTitulo="que-hacer-hoy" />
        {hayReservas || hayPagos || hayTraslados ? (
          <ul>
            {hayReservas ? (
              <Fila Icono={Clock} colorDelIcono={paleta.iconoDeAlerta} titulo={`${plural(hoy.porVencer.length, "reserva vence", "reservas vencen")} en las próximas ${hoy.horasDeAviso} h`}>
                <ul className="mt-1" aria-label="Reservas por vencer">
                  {hoy.porVencer.map((reserva) => (
                    <li key={reserva.id} className="not-first:border-t not-first:border-border">
                      <Link href={`/pedidos/${reserva.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:bg-relleno-suave">
                        <span className="min-w-0">
                          <b className="block truncate font-medium">{reserva.cliente}</b>
                          <span className="text-xs text-muted-foreground">
                            {reserva.codigo} · {reserva.plazo}
                          </span>
                        </span>
                        <b className="shrink-0 font-medium tabular-nums">{reserva.total}</b>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Fila>
            ) : null}
            {hayPagos ? (
              <Fila
                Icono={Wallet}
                colorDelIcono="text-muted-foreground"
                titulo={`${plural(hoy.porPagar, "pedido espera", "pedidos esperan")} el pago`}
                accion={
                  <Link href="/pedidos?estado=por-pagar" className={estiloDeBotonDelPanel("principal", true)}>
                    Ver pedidos por pagar
                  </Link>
                }
              >
                <p className="text-muted-foreground">Reservados, a la espera del pago del cliente.</p>
              </Fila>
            ) : null}
            {hayTraslados ? (
              <Fila
                Icono={ArrowLeftRight}
                colorDelIcono={paleta.iconoDeTraslado}
                titulo={plural(hoy.traslados.length, "traslado sugerido", "traslados sugeridos")}
                accion={
                  <Link href="/inventario" className={estiloDeBotonDelPanel("borde", true)}>
                    Ir a inventario
                  </Link>
                }
              >
                <ul className="mt-1 grid gap-1" aria-label="Traslados sugeridos">
                  {hoy.traslados.map((traslado) => (
                    <li key={traslado.sku} className="text-muted-foreground">
                      {traslado.texto}
                    </li>
                  ))}
                </ul>
              </Fila>
            ) : null}
          </ul>
        ) : (
          <p className="flex items-center gap-2 py-2 text-muted-foreground">
            <Check aria-hidden="true" className="size-5" />
            Todo en orden por hoy.
          </p>
        )}
      </Tarjeta>
    </section>
  );
}
