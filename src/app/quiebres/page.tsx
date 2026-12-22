import Link from "next/link";
import { redirect } from "next/navigation";
import {
  diasDeSimulacionPorDefecto,
  etiquetasDeAcierto,
  etiquetasDeSimulacion,
  filtrosDeQuiebres,
  opcionesDeDiasDeSimulacion,
  textosDeEstadoDeQuiebre,
  textosDeLaPantallaDeQuiebres as textos,
} from "@/config/quiebres";
import { sucursalesDelPanel } from "@/servidor/acciones/panel";
import { quiebresDelPanel, simulacionDeQuiebres } from "@/servidor/acciones/quiebres";
import { quienSoy } from "@/servidor/acciones/sesion";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { Tarjeta, TituloDePagina } from "../_componentes/panel/piezas";
import { ListaDeQuiebres } from "./lista-de-quiebres";

export const dynamic = "force-dynamic";

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

const claseDeFiltro =
  "inline-flex min-h-11 shrink-0 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold transition-colors aria-[current=page]:bg-foreground aria-[current=page]:text-background aria-[current=true]:bg-foreground aria-[current=true]:text-background";

export default async function PaginaDeQuiebres({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const estado = textoDe(consulta.estado) ?? "todos";
  const sucursales = await sucursalesDelPanel({});
  if (!sucursales.ok && sucursales.error === "sin_sesion") {
    redirect("/login");
  }
  const lista = sucursales.ok ? sucursales.datos : [];
  const sucursalElegida = lista.find((s) => s.id === textoDe(consulta.sucursal))?.id;
  const yo = await quienSoy({});
  const esDueno = yo.ok && yo.datos.rol === "dueno";
  const diasPedidos = Number(textoDe(consulta.dias));
  const dias = opcionesDeDiasDeSimulacion.includes(diasPedidos) ? diasPedidos : diasDeSimulacionPorDefecto;
  const quiebres = sucursales.ok && lista.length > 0 ? await quiebresDelPanel(sucursalElegida === undefined ? {} : { sucursalId: sucursalElegida }) : null;
  const simulacion = esDueno ? await simulacionDeQuiebres({ dias }) : null;
  const enlace = (cambios: { readonly estado?: string; readonly sucursal?: string | null; readonly dias?: number }) => {
    const parametros = new URLSearchParams();
    const estadoNuevo = cambios.estado ?? estado;
    const sucursalNueva = cambios.sucursal === undefined ? sucursalElegida : (cambios.sucursal ?? undefined);
    const diasNuevos = cambios.dias ?? dias;
    if (estadoNuevo !== "todos") parametros.set("estado", estadoNuevo);
    if (sucursalNueva !== undefined) parametros.set("sucursal", sucursalNueva);
    if (diasNuevos !== diasDeSimulacionPorDefecto) parametros.set("dias", String(diasNuevos));
    const texto = parametros.toString();
    return texto === "" ? "/quiebres" : `/quiebres?${texto}`;
  };
  const filas = quiebres?.ok ? quiebres.datos.filas : [];
  const visibles = estado === "todos" ? filas : filas.filter((fila) => fila.estado === estado);
  const cuenta = (clave: string) => filas.filter((fila) => fila.estado === clave).length;
  return (
    <PanelShell activo="quiebres">
      <TituloDePagina titulo={textos.titulo} texto={textos.explicacion} />
      {!sucursales.ok ? (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">{textos.sinAcceso}</p>
      ) : lista.length === 0 ? (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">{textos.sinSucursales}</p>
      ) : quiebres === null || !quiebres.ok ? (
        <p role="alert" className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">
          {textos.fallo}
        </p>
      ) : (
        <>
          <ul aria-label={textos.resumen} className="mt-7 grid gap-3 sm:grid-cols-3">
            {(["quebrado", "reponer_ya", "por_reponer"] as const).map((clave) => (
              <li key={clave}>
                <Tarjeta className="h-full">
                  <p className="text-sm text-muted-foreground">{textosDeEstadoDeQuiebre[clave]}</p>
                  <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{cuenta(clave)}</p>
                </Tarjeta>
              </li>
            ))}
          </ul>
          {lista.length > 1 ? (
            <nav aria-label="Sucursal" className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
              <Link href={enlace({ sucursal: null })} aria-current={sucursalElegida === undefined ? "page" : undefined} className={claseDeFiltro}>
                Todas las sucursales
              </Link>
              {lista.map((s) => (
                <Link key={s.id} href={enlace({ sucursal: s.id })} aria-current={sucursalElegida === s.id ? "page" : undefined} className={claseDeFiltro}>
                  {s.nombre}
                </Link>
              ))}
            </nav>
          ) : null}
          <nav aria-label="Estado del quiebre" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
            {filtrosDeQuiebres.map((filtro) => (
              <Link key={filtro.clave} href={enlace({ estado: filtro.clave })} aria-current={filtro.clave === estado ? "page" : undefined} className={claseDeFiltro}>
                {filtro.texto}
              </Link>
            ))}
          </nav>
          {visibles.length === 0 ? (
            <p className="mt-6 rounded-xl bg-white p-4 text-muted-foreground">{filas.length === 0 ? textos.vacioTodos : textos.vacioFiltro}</p>
          ) : (
            <ListaDeQuiebres filas={visibles} />
          )}
        </>
      )}
      {esDueno && sucursales.ok && lista.length > 0 ? (
        <section aria-labelledby="titulo-simulacion" className="mt-10">
          <h2 id="titulo-simulacion" className="text-xl font-bold tracking-tight">
            {textos.simulacion}
          </h2>
          <p className="mt-2 max-w-[60ch] text-muted-foreground">{textos.simulacionExplicacion}</p>
          <nav aria-label="Días de la simulación" className="mt-4 flex flex-wrap gap-2">
            {opcionesDeDiasDeSimulacion.map((opcion) => (
              <Link key={opcion} href={enlace({ dias: opcion })} aria-current={opcion === dias ? "true" : undefined} className={claseDeFiltro}>
                {opcion} días
              </Link>
            ))}
          </nav>
          {simulacion === null || !simulacion.ok ? (
            <p role="alert" className="mt-4 rounded-xl bg-white p-4 text-muted-foreground">
              {textos.simulacionFallo}
            </p>
          ) : (
            <>
              <p className="mt-4 font-semibold">{simulacion.datos.lectura}</p>
              <dl aria-label="Acierto del aviso" className="mt-4 grid gap-3 sm:grid-cols-2">
                {(["precision", "exhaustividad"] as const).map((clave) => {
                  const valor = simulacion.datos.acierto[clave];
                  return (
                    <Tarjeta key={clave}>
                      <dt className="text-sm text-muted-foreground">{etiquetasDeAcierto[clave]}</dt>
                      <dd className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{valor === null ? etiquetasDeAcierto.sinDatos : `${Math.round(valor * 100)}`}</dd>
                    </Tarjeta>
                  );
                })}
              </dl>
              <dl className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {(["aciertos", "falsasAlarmas", "noDetectados", "silenciosCorrectos"] as const).map((clave) => (
                  <Tarjeta key={clave}>
                    <dt className="text-sm text-muted-foreground">{etiquetasDeSimulacion[clave]}</dt>
                    <dd className="mt-1 text-2xl font-bold tabular-nums">{simulacion.datos.totales[clave]}</dd>
                  </Tarjeta>
                ))}
              </dl>
            </>
          )}
        </section>
      ) : null}
    </PanelShell>
  );
}
