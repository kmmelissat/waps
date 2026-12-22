import { redirect } from "next/navigation";
import { resumenDelPanel } from "@/servidor/acciones/panel";
import { quienSoy } from "@/servidor/acciones/sesion";
import { PanelShell } from "./_componentes/panel/panel-shell";
import { TituloDePagina } from "./_componentes/panel/piezas";
import { PedidosRecientes } from "./_componentes/panel/resumen/pedidos-recientes";
import { PorReponer } from "./_componentes/panel/resumen/por-reponer";
import { QueHacerHoy } from "./_componentes/panel/resumen/que-hacer-hoy";
import { UnidadesPorSucursal } from "./_componentes/panel/resumen/unidades-por-sucursal";
import { VentasDelMes } from "./_componentes/panel/resumen/ventas-del-mes";

export const dynamic = "force-dynamic";

const fechaDeHoy = () =>
  new Intl.DateTimeFormat("es-SV", { weekday: "long", day: "numeric", month: "long", timeZone: "America/El_Salvador" })
    .format(new Date())
    .replace(/^./, (letra) => letra.toUpperCase());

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
        <p className="mt-6 rounded-xl border border-border bg-card p-4 text-muted-foreground">Tu rol no tiene acceso al panel.</p>
      </PanelShell>
    );
  }
  const r = resultado.datos;
  return (
    <PanelShell activo="resumen">
      <TituloDePagina sobre={fechaDeHoy()} titulo="Resumen" texto={nombre === "" ? "Hola." : `Hola, ${nombre}.`} />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 md:gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <div className="order-1 lg:order-none">
            <QueHacerHoy hoy={r.hoy} />
          </div>
          <div className="order-4 lg:order-none">
            <PedidosRecientes recientes={r.recientes} />
          </div>
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <div className="order-2 lg:order-none">
            <VentasDelMes resumen={r} conReportes={yo.ok && yo.datos.rol === "dueno"} />
          </div>
          <div className="order-3 lg:order-none">
            <PorReponer productos={r.porReponer} />
          </div>
          <div className="order-5 lg:order-none">
            <UnidadesPorSucursal sucursales={r.porSucursal} />
          </div>
        </div>
      </div>
    </PanelShell>
  );
}
