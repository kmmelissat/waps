import Link from "next/link";
import { redirect } from "next/navigation";
import { etiquetasDeTipoDeHistorial, textosDeLaPantallaDeHistorial as textos, tiposDeHistorial } from "@/config/textos-del-historial";
import { historialDelPanel } from "@/servidor/acciones/historial";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { Tarjeta, TituloDePagina } from "../_componentes/panel/piezas";

export const dynamic = "force-dynamic";

const textoDe = (valor: string | string[] | undefined): string | undefined => (typeof valor === "string" && valor !== "" ? valor : undefined);

const claseDeCampo = "mt-1 min-h-11 w-full rounded-xl border border-border bg-white px-3 text-base";
const formatoDeFecha = new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" });

export default async function PaginaDeHistorial({ searchParams }: { readonly searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = await searchParams;
  const filtros = {
    desde: textoDe(consulta.desde),
    hasta: textoDe(consulta.hasta),
    sucursalId: textoDe(consulta.sucursal),
    usuarioId: textoDe(consulta.usuario),
    tipo: tiposDeHistorial.find((tipo) => tipo === textoDe(consulta.tipo)),
    antesDe: textoDe(consulta.antes),
  };
  const resultado = await historialDelPanel(filtros);
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  const datos = resultado.ok ? resultado.datos : null;
  const hayFiltros = Object.entries(filtros).some(([clave, valor]) => clave !== "antesDe" && valor !== undefined);
  const enlaceDeMas = () => {
    const parametros = new URLSearchParams();
    for (const [clave, valor] of Object.entries({ desde: filtros.desde, hasta: filtros.hasta, sucursal: filtros.sucursalId, usuario: filtros.usuarioId, tipo: filtros.tipo, antes: datos?.siguiente })) {
      if (valor !== undefined && valor !== null) parametros.set(clave, valor);
    }
    return `/historial?${parametros.toString()}`;
  };
  return (
    <PanelShell activo="agente">
      <TituloDePagina titulo={textos.titulo} texto={textos.explicacion} />
      {datos === null ? (
        <p role="alert" className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">
          {!resultado.ok && resultado.error === "no_autorizado" ? textos.sinAcceso : textos.fallo}
        </p>
      ) : (
        <>
          <form method="get" action="/historial" className="mt-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
            <label className="text-sm font-medium">
              {textos.desde}
              <input type="date" name="desde" defaultValue={filtros.desde} className={claseDeCampo} />
            </label>
            <label className="text-sm font-medium">
              {textos.hasta}
              <input type="date" name="hasta" defaultValue={filtros.hasta} className={claseDeCampo} />
            </label>
            <label className="text-sm font-medium">
              {textos.sucursal}
              <select name="sucursal" defaultValue={filtros.sucursalId ?? ""} className={claseDeCampo}>
                <option value="">{textos.todas}</option>
                {datos.sucursales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              {textos.usuario}
              <select name="usuario" defaultValue={filtros.usuarioId ?? ""} className={claseDeCampo}>
                <option value="">{textos.todos}</option>
                {datos.usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              {textos.tipo}
              <select name="tipo" defaultValue={filtros.tipo ?? ""} className={claseDeCampo}>
                <option value="">{textos.todos}</option>
                {tiposDeHistorial.map((tipo) => (
                  <option key={tipo} value={tipo}>
                    {etiquetasDeTipoDeHistorial[tipo]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button type="submit" className="min-h-11 flex-1 rounded-xl bg-foreground px-4 text-sm font-semibold text-background">
                {textos.filtrar}
              </button>
              {hayFiltros ? (
                <Link href="/historial" className="inline-flex min-h-11 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold">
                  {textos.limpiar}
                </Link>
              ) : null}
            </div>
          </form>
          {datos.filas.length === 0 ? (
            <p className="mt-6 rounded-xl bg-white p-4 text-muted-foreground">{textos.vacio}</p>
          ) : (
            <ul aria-label={textos.etiquetaDeLaLista} className="mt-6 grid gap-3">
              {datos.filas.map((fila) => (
                <li key={`${fila.tipo}-${fila.id}`}>
                  <Tarjeta className="grid gap-1 lg:grid-cols-[170px_120px_minmax(0,1.2fr)_150px_150px_minmax(0,1fr)] lg:items-center lg:gap-4">
                    <time dateTime={fila.creadoEn} className="text-sm text-muted-foreground">
                      {formatoDeFecha.format(new Date(fila.creadoEn))}
                    </time>
                    <p className="text-sm font-semibold">{etiquetasDeTipoDeHistorial[fila.tipo]}</p>
                    <p className="break-words font-medium">{fila.detalle}</p>
                    <p className="text-sm text-muted-foreground">{fila.sucursal ?? "—"}</p>
                    <p className="text-sm">{fila.autor ?? <span className="text-muted-foreground">{textos.sinAutor}</span>}</p>
                    <p className="break-words text-sm text-muted-foreground">{fila.motivo ?? textos.sinMotivo}</p>
                  </Tarjeta>
                </li>
              ))}
            </ul>
          )}
          {datos.siguiente === null ? null : (
            <Link href={enlaceDeMas()} className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-border bg-white px-4 text-sm font-semibold">
              {textos.verMas}
            </Link>
          )}
        </>
      )}
    </PanelShell>
  );
}
