import Link from "next/link";
import { redirect } from "next/navigation";
import { filtrosDePedidos } from "@/config/estados";
import { pedidosDelPanel, sucursalesDelPanel } from "@/servidor/acciones/panel";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TituloDePagina } from "../_componentes/panel/piezas";
import { BuscadorDePedidos } from "./buscador-de-pedidos";
import { ListaDePedidos } from "./lista-de-pedidos";
import { NuevoPedido } from "./nuevo-pedido";
import { SelectorDeSucursal } from "./selector-de-sucursal";

export const dynamic = "force-dynamic";

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

export default async function PaginaDePedidos({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const filtro = filtrosDePedidos.find((f) => f.clave === textoDe(consulta.estado)) ?? filtrosDePedidos[0];
  if (filtro === undefined) {
    throw new RangeError("No hay filtros de pedidos");
  }
  const busqueda = (textoDe(consulta.q) ?? "").trim().slice(0, 60);
  const sucursales = await sucursalesDelPanel({});
  if (!sucursales.ok && sucursales.error === "sin_sesion") {
    redirect("/login");
  }
  const lista = sucursales.ok ? sucursales.datos : [];
  const sucursalElegida = lista.find((s) => s.id === textoDe(consulta.sucursal))?.id;
  const primera = sucursales.ok
    ? await pedidosDelPanel({
        ...(filtro.estado === null ? {} : { estado: filtro.estado }),
        ...(sucursalElegida === undefined ? {} : { sucursalId: sucursalElegida }),
        ...(busqueda === "" ? {} : { busqueda }),
      })
    : null;
  const enlace = (clave: string, conBusqueda = true) => {
    const parametros = new URLSearchParams();
    if (clave !== "todos") parametros.set("estado", clave);
    if (sucursalElegida !== undefined) parametros.set("sucursal", sucursalElegida);
    if (conBusqueda && busqueda !== "") parametros.set("q", busqueda);
    const texto = parametros.toString();
    return texto === "" ? "/pedidos" : `/pedidos?${texto}`;
  };
  return (
    <PanelShell activo="pedidos">
      <TituloDePagina titulo="Pedidos" texto="Los más recientes primero. Pulsa un pedido para ver su detalle.">
        <div className="flex flex-wrap items-center gap-3">
          {lista.length > 1 ? (
            <SelectorDeSucursal sucursales={lista.map((s) => ({ id: s.id, nombre: s.nombre }))} elegida={sucursalElegida ?? ""} estado={filtro.clave} busqueda={busqueda} />
          ) : null}
          {lista.length > 0 ? <NuevoPedido sucursales={lista.map((s) => ({ id: s.id, nombre: s.nombre }))} /> : null}
        </div>
      </TituloDePagina>
      {!sucursales.ok ? (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Tu rol no tiene acceso a los pedidos.</p>
      ) : lista.length === 0 ? (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Tu usuario no tiene sucursales asignadas. Pide al dueño que te asigne una.</p>
      ) : (
        <>
          <div className="mt-7">
            <BuscadorDePedidos inicial={busqueda} estado={filtro.clave} sucursal={sucursalElegida ?? ""} />
          </div>
          <nav aria-label="Estado del pedido" className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
            {filtrosDePedidos.map((f) => (
              <Link
                key={f.clave}
                href={enlace(f.clave)}
                aria-current={f.clave === filtro.clave ? "page" : undefined}
                className="inline-flex min-h-11 shrink-0 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold transition-colors aria-[current=page]:bg-foreground aria-[current=page]:text-background"
              >
                {f.etiqueta}
              </Link>
            ))}
          </nav>
          {primera !== null && primera.ok ? (
            <ListaDePedidos
              key={`${filtro.clave}|${sucursalElegida ?? ""}|${busqueda}`}
              inicial={primera.datos}
              estado={filtro.estado}
              sucursalId={sucursalElegida ?? null}
              busqueda={busqueda}
              vacio={busqueda === "" ? filtro.vacio : `Nada coincide con "${busqueda}"`}
              quitarBusqueda={busqueda === "" ? null : enlace(filtro.clave, false)}
              verSucursal={lista.length > 1}
            />
          ) : (
            <div className="mt-8 rounded-xl border border-border bg-white p-8 text-center">
              <p className="font-semibold">No pudimos cargar los pedidos</p>
              <Link href={enlace(filtro.clave)} className="mt-4 inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground">
                Reintentar
              </Link>
            </div>
          )}
        </>
      )}
    </PanelShell>
  );
}
