import { ChevronLeft, ChevronRight, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { fichaDelCliente } from "@/servidor/acciones/clientes";
import { PanelShell } from "../../_componentes/panel/panel-shell";
import { InsigniaDeEstado, Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";

export const dynamic = "force-dynamic";

function Volver() {
  return (
    <Link href="/clientes" className={`-ml-2 inline-flex min-h-11 items-center gap-0.5 rounded-full px-2 text-sm font-semibold ${paleta.enlace}`}>
      <ChevronLeft aria-hidden="true" className="size-5" />
      Clientes
    </Link>
  );
}

function Dato({ titulo, valor }: { readonly titulo: string; readonly valor: string }) {
  return (
    <Tarjeta>
      <h2 className="text-sm font-semibold text-muted-foreground">{titulo}</h2>
      <p className="mt-2 text-xl font-bold tracking-tight tabular-nums">{valor}</p>
    </Tarjeta>
  );
}

export default async function PaginaDeFichaDeCliente({ params }: { readonly params: Promise<{ readonly clave: string }> }) {
  const { clave } = await params;
  const resultado = await fichaDelCliente({ clave });
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  if (!resultado.ok) {
    const noExiste = resultado.error === "rechazado" || resultado.error === "entrada_invalida";
    return (
      <PanelShell activo="pedidos">
        <Volver />
        <Tarjeta className="mt-4 py-14 text-center">
          <h1 className="text-2xl font-bold tracking-tight">{noExiste ? "Cliente no encontrado" : "No tienes acceso a los clientes"}</h1>
          <p className="mx-auto mt-2 max-w-[44ch] text-muted-foreground">
            {noExiste ? "Puede que no tenga pedidos o que solo haya comprado en una sucursal a la que no tienes acceso." : "Tu rol no ve los clientes."}
          </p>
        </Tarjeta>
      </PanelShell>
    );
  }
  const c = resultado.datos;
  return (
    <PanelShell activo="pedidos">
      <Volver />
      <header className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">{c.nombre}</h1>
          {c.telefono === null ? (
            <p className="mt-1 text-muted-foreground">Sin teléfono</p>
          ) : (
            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground tabular-nums">
              <Phone aria-hidden="true" className="size-4" />
              {c.telefono}
            </p>
          )}
        </div>
        {c.whatsapp === null ? null : (
          <a
            href={c.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground max-lg:w-full max-lg:justify-center"
          >
            <MessageCircle aria-hidden="true" className="size-5" />
            Escribir por WhatsApp
          </a>
        )}
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Dato titulo="Total comprado" valor={c.totalComprado} />
        <Dato titulo="Compras" valor={String(c.compras)} />
        <Dato titulo="Última compra" valor={c.ultimaCompra ?? "Aún no compra"} />
        <Dato titulo="Pedidos pendientes" valor={String(c.pendientes)} />
      </div>

      <h2 className="mt-8 text-sm font-semibold text-muted-foreground">Historial de pedidos</h2>
      <Tarjeta className="mt-3 !p-2">
        <ul aria-label="Historial de pedidos">
          {c.pedidos.map((pedido) => (
            <li key={pedido.id} className="[&:not(:first-child)]:border-t [&:not(:first-child)]:border-border">
              <Link href={`/pedidos/${pedido.id}`} className="flex min-h-14 items-center justify-between gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-muted/60">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-sm">{pedido.codigo}</b>
                    <InsigniaDeEstado estado={pedido.estado} etiqueta={pedido.etiqueta} />
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{pedido.productos}</p>
                  <p className="text-xs text-muted-foreground">
                    {pedido.fecha}
                    {` · ${pedido.sucursal}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <b className="tabular-nums">{pedido.total}</b>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </PanelShell>
  );
}
