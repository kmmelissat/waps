import Link from "next/link";
import { redirect } from "next/navigation";
import { textosDeLaPantallaDeEntregas as textos } from "@/config/entregas";
import { entregasDelPanel } from "@/servidor/acciones/entregas";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TituloDePagina } from "../_componentes/panel/piezas";
import { AgregarEntrega } from "./agregar-entrega";
import { TarjetaDeEntrega } from "./tarjeta-de-entrega";

export const dynamic = "force-dynamic";

const vistas = [
  { clave: "activas", texto: textos.activas, ruta: "/entregas", vacio: textos.vacioActivas },
  { clave: "terminadas", texto: textos.terminadas, ruta: "/entregas?vista=terminadas", vacio: textos.vacioTerminadas },
] as const;

export default async function PaginaDeEntregas({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const vista = consulta.vista === "terminadas" ? vistas[1] : vistas[0];
  const resultado = await entregasDelPanel({ vista: vista.clave });
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="entregas">
      <TituloDePagina titulo={textos.titulo} texto={resultado.ok && resultado.datos.esRepartidor ? textos.explicacionDelRepartidor : textos.explicacion} />
      {!resultado.ok ? (
        <p role="alert" className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">
          {textos.fallo}
        </p>
      ) : (
        <>
          <nav aria-label="Estado de las entregas" className="mt-6 flex gap-2">
            {vistas.map((opcion) => (
              <Link
                key={opcion.clave}
                href={opcion.ruta}
                aria-current={opcion.clave === vista.clave ? "page" : undefined}
                className="inline-flex min-h-11 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold transition-colors aria-[current=page]:bg-foreground aria-[current=page]:text-background"
              >
                {opcion.texto}
              </Link>
            ))}
          </nav>
          {resultado.datos.pedidosSinEntrega.length === 0 ? null : <AgregarEntrega pedidos={resultado.datos.pedidosSinEntrega} />}
          {resultado.datos.entregas.length === 0 ? (
            <p className="mt-6 rounded-xl bg-white p-4 text-muted-foreground">{vista.vacio}</p>
          ) : (
            <ul aria-label={textos.lista} className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[repeat(2,minmax(0,1fr))] lg:items-start">
              {resultado.datos.entregas.map((entrega) => (
                <li key={entrega.id}>
                  <TarjetaDeEntrega entrega={entrega} repartidores={resultado.datos.repartidores} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </PanelShell>
  );
}
