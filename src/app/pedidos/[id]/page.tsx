import { ChevronLeft, Clock, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { detalleDelPedido } from "@/servidor/acciones/panel";
import { PanelShell } from "../../_componentes/panel/panel-shell";
import { InsigniaDeEstado, Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";
import { AccionesDelPedido } from "./acciones-del-pedido";

export const dynamic = "force-dynamic";

function Volver() {
  return (
    <Link href="/pedidos" className={`-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-sm font-semibold ${paleta.enlace}`}>
      <ChevronLeft aria-hidden="true" className="size-5" />
      Pedidos
    </Link>
  );
}

function Ficha({ titulo, children }: { readonly titulo: string; readonly children: React.ReactNode }) {
  return (
    <Tarjeta>
      <h2 className="text-sm font-semibold text-muted-foreground">{titulo}</h2>
      <div className="mt-3">{children}</div>
    </Tarjeta>
  );
}

export default async function PaginaDeDetalleDePedido({ params }: { readonly params: Promise<{ readonly id: string }> }) {
  const { id } = await params;
  const resultado = await detalleDelPedido({ pedidoId: id });
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  if (!resultado.ok) {
    const noExiste = resultado.error === "rechazado" || resultado.error === "entrada_invalida";
    return (
      <PanelShell activo="pedidos">
        <Volver />
        <Tarjeta className="mt-4 py-14 text-center">
          <h1 className="text-2xl font-bold tracking-tight">{noExiste ? "Pedido no encontrado" : "No tienes acceso a este pedido"}</h1>
          <p className="mx-auto mt-2 max-w-[44ch] text-muted-foreground">{noExiste ? "Puede que ya no exista o que sea de una sucursal a la que no tienes acceso." : "Tu rol no ve los pedidos."}</p>
          <Link href="/pedidos" className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground">
            Volver a la lista
          </Link>
        </Tarjeta>
      </PanelShell>
    );
  }
  const p = resultado.datos;
  return (
    <PanelShell activo="pedidos">
      <Volver />
      <header className="mt-2">
        <p className="text-xs font-semibold text-muted-foreground">Pedido · {p.creado}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{p.codigo}</h1>
          <InsigniaDeEstado estado={p.estado} etiqueta={p.etiqueta} />
        </div>
        {p.plazo === null ? null : (
          <p className="mt-2 flex items-center gap-1.5 text-muted-foreground">
            <Clock aria-hidden="true" className="size-4" />
            {p.plazo} para pagar
          </p>
        )}
      </header>

      <AccionesDelPedido pedidoId={p.id} acciones={p.acciones} nota={p.notaDeCancelacion} />

      {p.avisoDeVencido === null ? null : (
        <p role="status" className={`mt-5 rounded-xl px-4 py-3 text-sm font-semibold ${paleta.aviso}`}>
          {p.avisoDeVencido}
        </p>
      )}

      <div className="mt-7 grid gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <div className="grid gap-4">
          <Tarjeta className="!p-2">
            <h2 className="px-4 pt-4 pb-2 text-sm font-semibold text-muted-foreground">Productos</h2>
            <ul aria-label="Productos del pedido">
              {p.lineas.map((linea) => (
                <li key={`${linea.sku}-${linea.identificador ?? ""}`} className="flex items-start justify-between gap-4 px-4 py-3.5 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-border">
                  <div className="min-w-0">
                    <p className="font-semibold">{linea.producto}</p>
                    <p className="text-xs text-muted-foreground">
                      {linea.sku}
                      {linea.identificador === null ? "" : ` · ${linea.identificador}`}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                      {linea.cantidad} × {linea.precioUnitario}
                    </p>
                  </div>
                  <b className="shrink-0 tabular-nums">{linea.subtotal}</b>
                </li>
              ))}
            </ul>
            <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-border px-4 py-4">
              <span className="text-sm font-semibold">Total</span>
              <b className="text-2xl font-bold tracking-tight tabular-nums">{p.total}</b>
            </div>
          </Tarjeta>
          <p className="px-2 text-xs text-muted-foreground">Pago simulado: el demo no cobra ni guarda datos de tarjeta.</p>
        </div>

        <div className="grid gap-4">
          <Ficha titulo="Cliente">
            <p className="font-semibold">{p.cliente}</p>
            {p.telefono === null ? null : (
              <p className="mt-1 flex items-center gap-1.5 text-muted-foreground tabular-nums">
                <Phone aria-hidden="true" className="size-4" />
                {p.telefono}
              </p>
            )}
          </Ficha>
          <Ficha titulo="Sucursal">
            <p className="font-semibold">{p.sucursal.nombre}</p>
            {p.sucursal.direccion === null ? null : (
              <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                <MapPin aria-hidden="true" className="size-4 shrink-0" />
                {p.sucursal.direccion}
              </p>
            )}
            {p.sucursal.horario === null ? null : <p className="mt-1 text-sm text-muted-foreground">{p.sucursal.horario}</p>}
          </Ficha>
          <Ficha titulo="Historial">
            <ol aria-label="Historial del pedido" className="grid gap-4">
              {p.historial.map((cambio, indice) => (
                <li key={`${cambio.etiqueta}-${cambio.cuando}-${indice}`} className="grid grid-cols-[12px_1fr] gap-3">
                  <span aria-hidden="true" className="mt-1.5 size-2.5 rounded-full bg-primary" />
                  <div>
                    <p className="font-semibold">{cambio.etiqueta}</p>
                    <p className="text-sm text-muted-foreground">
                      {cambio.cuando} · por {cambio.autor}
                    </p>
                    {cambio.motivo === null ? null : <p className="mt-1 text-sm">Motivo: {cambio.motivo}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Ficha>
        </div>
      </div>
    </PanelShell>
  );
}
