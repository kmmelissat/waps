import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { textosDelSeguimientoDeEntrega as textos } from "@/config/entregas";
import { marcaDelComercio } from "@/servidor/acciones/panel";
import { seguimientoDeEntrega } from "@/servidor/acciones/entregas";
import { InsigniaDemo, Logo } from "../../../_componentes/panel/logo";
import { ActualizarSolo } from "../../../_componentes/tienda/seguimiento/actualizar-solo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: textos.titulo, referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function SeguimientoDeEntrega({ params }: { readonly params: Promise<{ readonly token: string }> }) {
  const { token } = await params;
  const [respuesta, marca] = await Promise.all([seguimientoDeEntrega({ token }), marcaDelComercio({})]);
  if (!respuesta.ok && (respuesta.error === "entrada_invalida" || respuesta.detalle === "no_encontrado")) {
    notFound();
  }
  return (
    <main id="contenido" className="mx-auto w-full max-w-xl px-5 py-6 lg:py-12">
      <div className="flex items-center gap-2.5">
        <Logo texto={marca.ok ? marca.datos.logoTexto : "comercio"} />
        <InsigniaDemo />
      </div>
      {!respuesta.ok ? (
        <>
          <ActualizarSolo />
          <p role="alert" className="mt-10 rounded-xl border border-border p-4">
            {textos.fallo}
          </p>
        </>
      ) : (
        <>
          {respuesta.datos.terminada ? null : <ActualizarSolo />}
          <p className="mt-10 text-sm font-semibold text-muted-foreground">
            {textos.pedido} {respuesta.datos.codigo}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{respuesta.datos.etiqueta}</h1>
          <p className="mt-3 text-muted-foreground">
            {textos.saleDe} {respuesta.datos.sucursal}.{respuesta.datos.repartidor === null ? "" : ` ${textos.repartidor} ${respuesta.datos.repartidor}.`}
          </p>
          <h2 className="mt-10 text-lg font-semibold">{textos.historial}</h2>
          <ol aria-label={textos.historial} className="mt-3 divide-y divide-black/5 rounded-xl border border-border">
            {[...respuesta.datos.historial].reverse().map((cambio, indice) => (
              <li key={`${cambio.etiqueta}-${String(indice)}`} className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5 text-sm">
                <b className="font-semibold">{cambio.etiqueta}</b>
                <span className="text-muted-foreground">{cambio.fecha}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </main>
  );
}
