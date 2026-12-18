import { redirect } from "next/navigation";
import { resumenDelPanel } from "@/servidor/acciones/panel";
import { PanelShell } from "./_componentes/panel/panel-shell";

export const dynamic = "force-dynamic";

const fechaDeHoy = () =>
  new Intl.DateTimeFormat("es-SV", { weekday: "long", day: "numeric", month: "long", timeZone: "America/El_Salvador" })
    .format(new Date())
    .replace(/^./, (letra) => letra.toUpperCase());

function Cifra({ etiqueta, valor, nota }: { readonly etiqueta: string; readonly valor: string | number; readonly nota: string }) {
  return (
    <div className="border-b border-border py-5 pr-4 even:border-l even:pl-5 md:border-l md:px-6 md:first:border-l-0 md:first:pl-0">
      <p className="text-xs font-semibold text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 text-[38px] leading-tight font-light tracking-tighter">{valor}</p>
      <p className="text-xs text-muted-foreground">{nota}</p>
    </div>
  );
}

function Seccion({ titulo, subtitulo, children }: { readonly titulo: string; readonly subtitulo: string; readonly children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
      <p className="mb-5 text-[13px] text-muted-foreground">{subtitulo}</p>
      {children}
    </section>
  );
}

const colorDeEstado: Readonly<Record<string, string>> = {
  reservado: "bg-[#fcefb6]",
  pagado: "bg-[#dce8ff]",
  preparado: "bg-[#ddf2e8]",
  entregado: "bg-[#bfe6d2]",
  cancelado: "bg-[#ecece9] text-[#4c4d52]",
};

export default async function PaginaDeResumen() {
  const resultado = await resumenDelPanel({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  if (!resultado.ok) {
    return (
      <PanelShell activo="resumen">
        <h1 className="text-[clamp(34px,6vw,52px)] leading-none font-light tracking-tighter">Resumen</h1>
        <p className="mt-6 rounded-2xl bg-muted p-4 text-muted-foreground">Tu rol no tiene acceso al inventario.</p>
      </PanelShell>
    );
  }
  const r = resultado.datos;
  return (
    <PanelShell activo="resumen">
      <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{fechaDeHoy()}</p>
      <h1 className="mt-1.5 text-[clamp(34px,6vw,52px)] leading-none font-light tracking-tighter">Resumen</h1>
      <p className="mt-2 text-muted-foreground">Datos de prueba, inventados para el demo</p>

      <div className="mt-8 grid grid-cols-2 border-t border-border md:grid-cols-4">
        <Cifra
          etiqueta="Ventas del mes"
          valor={r.ventas.mes}
          nota={r.ventas.variacion === null ? "Sin ventas comparables del mes pasado" : `${r.ventas.variacion >= 0 ? "+" : ""}${r.ventas.variacion} % frente al mes pasado`}
        />
        <Cifra etiqueta="Pedidos por pagar" valor={r.pedidosPorPagar} nota="Reservados sin pagar" />
        <Cifra etiqueta="Unidades disponibles" valor={r.unidades.toLocaleString("en-US")} nota={`${r.reservadas} reservadas`} />
        <Cifra etiqueta="Por agotarse" valor={r.porAgotarse} nota={`Quedan ${r.umbral} o menos · ${r.agotados} sin existencias`} />
      </div>

      <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-x-20">
        <Seccion titulo="Ventas de la semana" subtitulo={`Total de los últimos 7 días: ${r.ventas.semana}`}>
          <ol className="flex h-52 items-end gap-2.5 pt-6" aria-label="Ventas por día">
            {r.ventas.dias.map((dia) => (
              <li key={dia.dia} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2 text-xs text-muted-foreground" title={dia.total}>
                <span className="text-[11px] font-semibold text-foreground">{dia.corto}</span>
                <span className={`block w-full max-w-11 rounded-t-[10px] rounded-b-sm ${dia.esHoy ? "bg-primary" : "bg-[#e6e6e3]"}`} style={{ height: `${dia.altura}%` }} />
                {dia.etiqueta}
              </li>
            ))}
          </ol>
        </Seccion>

        <Seccion titulo="Pedidos recientes" subtitulo="Los más nuevos primero">
          {r.recientes.length === 0 ? (
            <p className="rounded-2xl bg-muted p-4 text-muted-foreground">Aún no hay pedidos.</p>
          ) : (
            <ul aria-label="Pedidos recientes" className="border-b border-border">
              {r.recientes.map((pedido) => (
                <li key={pedido.codigo} className="flex min-h-14 items-center justify-between gap-3 border-t border-border py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {pedido.codigo} · {pedido.cliente}
                    </p>
                    <p className="text-[12.5px] text-muted-foreground">
                      {pedido.sucursal} · {pedido.detalle}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <b>{pedido.total}</b>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${colorDeEstado[pedido.estado] ?? "bg-muted"}`}>{pedido.etiqueta}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <div className="lg:grid lg:grid-cols-[1.25fr_1fr] lg:gap-x-20">
        <Seccion titulo="Por reponer" subtitulo="Lo que menos queda entre todas las sucursales">
          {r.porReponer.length === 0 ? (
            <p className="rounded-2xl bg-muted p-4 text-muted-foreground">Nada se está agotando.</p>
          ) : (
            <ul aria-label="Por reponer">
              {r.porReponer.map((producto) => (
                <li key={producto.sku} className="grid grid-cols-[1fr_auto] gap-x-3 border-t border-border py-3.5">
                  <b className="font-semibold">{producto.nombre}</b>
                  <b>{producto.disponible === 0 ? "Agotado" : `${producto.disponible} u.`}</b>
                  <span className="text-[12.5px] text-muted-foreground">{producto.sku}</span>
                  <span className="col-span-2 mt-1.5 h-1 overflow-hidden rounded-sm bg-muted" aria-hidden="true">
                    <span className="block h-full rounded-sm bg-primary" style={{ width: `${producto.nivel}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Unidades por sucursal" subtitulo="Disponibles hoy">
          <ul aria-label="Unidades por sucursal">
            {r.porSucursal.map((sucursal) => (
              <li key={sucursal.id} className="grid min-h-11 grid-cols-[110px_1fr_44px] items-center gap-3 border-t border-border py-2.5 text-sm">
                <span>{sucursal.nombre}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span className="block h-full rounded-full bg-foreground" style={{ width: `${sucursal.nivel}%` }} />
                </span>
                <b className="text-right">{sucursal.unidades}</b>
              </li>
            ))}
          </ul>
        </Seccion>
      </div>
    </PanelShell>
  );
}
