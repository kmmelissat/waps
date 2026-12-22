import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { reporteDeVentas } from "@/servidor/acciones/reportes";
import { paleta } from "../_componentes/paleta";
import { estiloDeBotonDelPanel } from "../_componentes/panel/boton-del-panel";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { Tarjeta, TituloDePagina } from "../_componentes/panel/piezas";
import { BotonExcel } from "./boton-excel";
import { Cifra, ListaConBarras, ListaDeRanking, TablaDeProductos } from "./filas";
import { VentasPorDia } from "./ventas-por-dia";

export const dynamic = "force-dynamic";

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

const estiloDeCampo = "h-11 w-full rounded-xl border border-border bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

function enlaceDeRango(desde: string, hasta: string, sucursalId: string): string {
  const parametros = new URLSearchParams({ desde, hasta });
  if (sucursalId !== "") parametros.set("sucursal", sucursalId);
  return `/reportes?${parametros.toString()}`;
}

export default async function PaginaDeReportes({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const resultado = await reporteDeVentas({ desde: textoDe(consulta.desde), hasta: textoDe(consulta.hasta), sucursalId: textoDe(consulta.sucursal) });
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  if (!resultado.ok) {
    return (
      <PanelShell activo="resumen">
        <TituloDePagina titulo="Reportes" />
        <p className="mt-6 rounded-xl border border-border bg-card p-4 text-muted-foreground">Solo el dueño puede ver los reportes.</p>
      </PanelShell>
    );
  }
  const r = resultado.datos;
  return (
    <PanelShell activo="resumen">
      <TituloDePagina titulo="Reportes" texto="Lo que vendiste y lo que ganaste. Cuenta los pedidos pagados que no se cancelaron.">
        <Link href="/" className="inline-flex min-h-11 items-center text-sm text-muted-foreground transition-colors hover:text-foreground">
          Volver al Resumen
        </Link>
      </TituloDePagina>

      <section aria-label="Filtros" className="mt-6">
        <Tarjeta>
          <form action="/reportes" method="get" className="grid gap-4 md:grid-cols-[repeat(3,minmax(0,1fr))_auto] md:items-end">
            <label className="grid gap-1.5 text-sm font-semibold">
              Desde
              <input type="date" name="desde" defaultValue={r.rango.desde} max={r.hoy} required className={estiloDeCampo} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Hasta
              <input type="date" name="hasta" defaultValue={r.rango.hasta} max={r.hoy} required className={estiloDeCampo} />
            </label>
            <label className="relative grid gap-1.5 text-sm font-semibold">
              Sucursal
              <select name="sucursal" defaultValue={r.sucursalElegida} className={`${estiloDeCampo} appearance-none pr-11 font-normal`}>
                <option value="">Todas las sucursales</option>
                {r.sucursales.map((sucursal) => (
                  <option key={sucursal.id} value={sucursal.id}>
                    {sucursal.nombre}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 bottom-3.5 size-4 text-muted-foreground" />
            </label>
            <button type="submit" className={estiloDeBotonDelPanel("principal", true)}>
              Ver reporte
            </button>
          </form>
          <nav aria-label="Rangos rápidos" className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
            {r.atajos.map((atajo) => {
              const activo = atajo.desde === r.rango.desde && atajo.hasta === r.rango.hasta;
              return (
                <Link
                  key={atajo.clave}
                  href={enlaceDeRango(atajo.desde, atajo.hasta, r.sucursalElegida)}
                  aria-current={activo ? "true" : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm transition-colors ${activo ? "border-transparent bg-primary font-semibold text-primary-foreground" : "border-border bg-card hover:bg-relleno-suave"}`}
                >
                  {atajo.etiqueta}
                </Link>
              );
            })}
          </nav>
        </Tarjeta>
        {r.aviso === null ? null : (
          <p role="status" className={`mt-3 rounded-xl px-4 py-3 text-sm ${paleta.aviso}`}>
            {r.aviso}
          </p>
        )}
      </section>

      <div className="mt-6 flex flex-col gap-4 md:gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Del {r.rango.desde} al {r.rango.hasta}
          </p>
          <div className="sm:w-52">
            <BotonExcel desde={r.rango.desde} hasta={r.rango.hasta} sucursalId={r.sucursalElegida} />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          <Cifra etiqueta="Ventas" valor={r.cifras.ventas} nota={`${r.cifras.pedidos.toLocaleString("en-US")} pedidos · ${r.cifras.unidades.toLocaleString("en-US")} unidades`} />
          <Cifra etiqueta="Costo" valor={r.cifras.costo} nota="De lo que se vendió" />
          <Cifra etiqueta="Ganancia" valor={r.cifras.ganancia} alerta={r.enPerdida} nota="Ventas menos costo" />
          <Cifra etiqueta="Margen" valor={r.cifras.margen} alerta={r.enPerdida} nota="Ganancia sobre ventas" />
        </dl>

        <VentasPorDia dias={r.porDia} />

        <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
          <ListaConBarras id="por-sucursal" titulo="Por sucursal" filas={r.porSucursal} vacio="No hay ventas por sucursal en estas fechas." />
          <ListaConBarras id="por-categoria" titulo="Por categoría" filas={r.porCategoria} vacio="No hay ventas por categoría en estas fechas." />
          <ListaDeRanking id="mas-vendidos" titulo="Lo más vendido" filas={r.masVendidos} vacio="Todavía no se vendió nada en estas fechas." />
          <ListaDeRanking id="menos-vendidos" titulo="Lo menos vendido" filas={r.menosVendidos} vacio="Aparece cuando hay más de cinco productos vendidos." />
        </div>

        <TablaDeProductos filas={r.porProducto} total={r.totalDeProductos} />
      </div>
    </PanelShell>
  );
}
