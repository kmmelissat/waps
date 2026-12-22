import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { textosDeRechazoDeLaTienda } from "@/config/tienda";
import { pedidoDeLaTienda } from "@/servidor/acciones/compra";
import { ActualizarSolo } from "../../../_componentes/tienda/seguimiento/actualizar-solo";
import { LineaDePasos } from "../../../_componentes/tienda/seguimiento/linea-de-pasos";
import { RecordarPedido } from "../../../_componentes/tienda/seguimiento/recordar-pedido";
import { paleta } from "../../../_componentes/paleta";
import { buttonVariants } from "../../../_componentes/ui/button";
import { PanelDePagoDePrueba } from "./panel-de-pago";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mi pedido", referrer: "no-referrer", robots: { index: false, follow: false } };

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

export default async function PedidoDeLaTienda({
  params,
  searchParams,
}: {
  readonly params: Promise<{ codigo: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ codigo }, consulta] = await Promise.all([params, searchParams]);
  const token = textoDe(consulta.t);
  if (token === undefined) {
    notFound();
  }
  const respuesta = await pedidoDeLaTienda({ codigo, token });
  if (!respuesta.ok && (respuesta.error === "entrada_invalida" || respuesta.detalle === "no_encontrado")) {
    notFound();
  }
  if (!respuesta.ok) {
    return (
      <section className="py-16 text-center">
        {respuesta.detalle === "demasiados_intentos" ? <ActualizarSolo /> : null}
        <h1 className="text-3xl font-semibold tracking-tight">No pudimos cargar tu pedido</h1>
        <p className="mt-2 text-muted-foreground">{textosDeRechazoDeLaTienda[respuesta.detalle ?? ""] ?? "Intenta otra vez en un momento."}</p>
      </section>
    );
  }
  const pedido = respuesta.datos;
  const recienPagado = textoDe(consulta.nuevo) === "1" && pedido.estado === "pagado";
  const cancelado = pedido.estado === "cancelado";
  return (
    <section>
      {recienPagado ? (
        <div role="status" className={`mb-10 flex items-start gap-4 rounded-xl p-5 ${paleta.exito}`}>
          <CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
          <div>
            <p className="text-xl font-semibold">¡Listo, {pedido.cliente.split(" ")[0]}!</p>
            <p className="mt-1 text-sm">Tu pedido está pagado (de prueba). Demo: no se cobró nada.</p>
          </div>
        </div>
      ) : null}

      <p className="text-sm font-semibold text-muted-foreground">Mi pedido</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight lg:text-4xl">Pedido {pedido.codigo}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-3">
        <span className="inline-flex rounded-full bg-(--tienda-marca-suave) px-3 py-1 text-sm font-semibold text-(--tienda-marca-hondo)">{pedido.etiqueta}</span>
        {pedido.plazo === null ? null : <span className="text-sm text-muted-foreground">{pedido.plazo}</span>}
      </p>

      <RecordarPedido codigo={pedido.codigo} token={token} />
      {pedido.estado === "entregado" || cancelado ? null : <ActualizarSolo />}
      {pedido.pasos.length === 0 ? null : (
        <div className="mt-8">
          <LineaDePasos pasos={pedido.pasos} />
        </div>
      )}

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px] lg:items-start lg:gap-16">
        <div className="grid gap-10">
          {pedido.pagoSimulado ? <PanelDePagoDePrueba codigo={pedido.codigo} token={token} /> : null}
          {pedido.estado === "reservado" && !pedido.pagoSimulado ? (
            <p className="rounded-[24px] bg-(--tienda-lienzo) px-4 py-4 text-sm">Tu pedido está reservado. {pedido.plazo}. El pago de prueba no está activo en esta tienda.</p>
          ) : null}
          {cancelado ? (
            <div className="rounded-[24px] bg-(--tienda-lienzo) p-5">
              <p className="font-semibold">{pedido.vencido ? "Venció el plazo para pagar" : "Este pedido se canceló"}</p>
              <p className="mt-1 text-sm text-muted-foreground">Liberamos lo que tenías reservado.</p>
              <Link href="/tienda" className={`${buttonVariants({ size: "lg" })} mt-4`}>
                Hacer un pedido nuevo
              </Link>
            </div>
          ) : null}

          <div>
            <h2 className="text-lg font-semibold">{pedido.entrega === null ? "Dónde lo recoges" : "Entrega local"}</h2>
            {pedido.entrega === null ? (
              <div className="mt-3 rounded-[24px] bg-(--tienda-lienzo) px-4 py-4 text-sm">
                <b className="block font-semibold">{pedido.sucursal.nombre}</b>
                {pedido.sucursal.direccion === null ? null : <span className="block text-muted-foreground">{pedido.sucursal.direccion}</span>}
                {pedido.sucursal.horario === null ? null : <span className="block text-muted-foreground">{pedido.sucursal.horario}</span>}
                <span className="mt-2 block text-muted-foreground">Presenta tu código {pedido.codigo}.</span>
              </div>
            ) : (
              <div className="mt-3 rounded-[24px] bg-(--tienda-lienzo) px-4 py-4 text-sm">
                <b className="block font-semibold">{pedido.entrega.etiqueta}</b>
                <span className="block text-muted-foreground">{pedido.entrega.direccion}</span>
                {pedido.entrega.referencia === null ? null : <span className="block text-muted-foreground">Referencia: {pedido.entrega.referencia}</span>}
                <span className="mt-2 block text-muted-foreground">Sale desde {pedido.sucursal.nombre}.</span>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-lg font-semibold">Historial</h2>
            <ol aria-label="Historial del pedido" className="mt-3 divide-y divide-black/5 rounded-[24px] bg-(--tienda-lienzo)">
              {[...pedido.historial].reverse().map((cambio, indice) => (
                <li key={`${cambio.estado}-${String(indice)}`} className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5 text-sm">
                  <b className="font-semibold">{cambio.etiqueta}</b>
                  <span className="text-muted-foreground">{cambio.fecha}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <aside aria-label="Resumen del pedido" className="rounded-[24px] bg-(--tienda-lienzo) p-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Productos</h2>
          <ul aria-label="Productos del pedido" className="mt-4 grid gap-3 text-sm">
            {pedido.lineas.map((linea) => (
              <li key={linea.nombre} className="flex justify-between gap-4">
                <span>
                  {linea.cantidad} × {linea.nombre}
                </span>
                <span className="shrink-0 tabular-nums">{linea.subtotal}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-baseline justify-between border-t border-black/5 pt-4">
            <span className="font-semibold">Total</span>
            <b className="text-xl font-semibold tabular-nums">{pedido.total}</b>
          </div>
        </aside>
      </div>
    </section>
  );
}
