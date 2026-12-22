"use client";
import { CircleAlert, CircleCheck, CircleHelp, CircleMinus, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { paleta } from "../../_componentes/paleta";
import { Button } from "../../_componentes/ui/button";
import type { FilaRevisada, FiltroDeFilas } from "./tipos";

const filtros: readonly { readonly valor: FiltroDeFilas; readonly texto: string }[] = [
  { valor: "todas", texto: "Todas" },
  { valor: "errores", texto: "Errores" },
  { valor: "avisos", texto: "Avisos" },
  { valor: "listas", texto: "Listas" },
  { valor: "por_confirmar", texto: "Por confirmar" },
];

const columnasDeLaTabla = "lg:grid-cols-[4rem_minmax(0,1fr)_8.5rem]";

function Estado({ estado }: { readonly estado: FilaRevisada["estado"] }) {
  const datos: Readonly<Record<FilaRevisada["estado"], { readonly texto: string; readonly icono: ReactNode; readonly clases: string }>> = {
    lista: { texto: "Lista", icono: <CircleCheck aria-hidden="true" className="size-4" />, clases: "text-muted-foreground" },
    aviso: { texto: "Aviso", icono: <TriangleAlert aria-hidden="true" className="size-4" />, clases: paleta.aviso },
    error: { texto: "Error", icono: <CircleAlert aria-hidden="true" className="size-4" />, clases: paleta.error },
    por_confirmar: { texto: "Por confirmar", icono: <CircleHelp aria-hidden="true" className="size-4" />, clases: paleta.aviso },
    ignorada: { texto: "Ignorada", icono: <CircleMinus aria-hidden="true" className="size-4" />, clases: "text-muted-foreground" },
  };
  const { texto, icono, clases } = datos[estado];
  return (
    <span className={`inline-flex w-fit items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${clases}`}>
      {icono}
      {texto}
    </span>
  );
}

function identificador(fila: FilaRevisada): string {
  return fila.valores.imei ?? (fila.valores.cantidad === undefined ? "" : `${fila.valores.cantidad} uds.`);
}

export function FilasDeCarga({
  filas,
  total,
  filtro,
  busqueda,
  conteos,
  cargando,
  error,
  nombresDeSucursal,
  alFiltrar,
  alBuscar,
  alVerMas,
}: {
  readonly filas: readonly FilaRevisada[];
  readonly total: number;
  readonly filtro: FiltroDeFilas;
  readonly busqueda: string;
  readonly alBuscar: (busqueda: string) => void;
  readonly conteos: Readonly<Record<FiltroDeFilas, number>>;
  readonly cargando: boolean;
  readonly error: string | null;
  readonly nombresDeSucursal: ReadonlyMap<string, string>;
  readonly alFiltrar: (filtro: FiltroDeFilas) => void;
  readonly alVerMas: () => void;
}) {
  const visibles = filtros.filter((candidato) => candidato.valor !== "por_confirmar" || conteos.por_confirmar > 0 || filtro === "por_confirmar");
  return (
    <section aria-label="Detalle de filas" className="flex min-w-0 flex-col gap-4">
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(evento) => {
          evento.preventDefault();
          const texto = new FormData(evento.currentTarget).get("busqueda");
          alBuscar(typeof texto === "string" ? texto.trim() : "");
        }}
      >
        <input
          type="search"
          name="busqueda"
          defaultValue={busqueda}
          maxLength={100}
          aria-label="Buscar por IMEI, SKU o nombre"
          placeholder="IMEI, SKU o nombre"
          onChange={(evento) => {
            if (evento.target.value === "") {
              alBuscar("");
            }
          }}
          className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base text-foreground"
        />
        <Button type="submit" variant="outline" disabled={cargando}>
          Buscar
        </Button>
      </form>
      {busqueda === "" || cargando ? null : (
        <p role="status" className="text-sm text-muted-foreground">
          {total === 1 ? "1 fila coincide" : `${total} filas coinciden`} con «{busqueda}»
        </p>
      )}
      <div role="group" aria-label="Filtrar filas" className="flex flex-wrap gap-2">
        {visibles.map((candidato) => (
          <Button
            key={candidato.valor}
            variant={filtro === candidato.valor ? "default" : "outline"}
            aria-pressed={filtro === candidato.valor}
            disabled={cargando}
            onClick={() => {
              alFiltrar(candidato.valor);
            }}
          >
            {candidato.texto} ({conteos[candidato.valor]})
          </Button>
        ))}
      </div>
      {error === null ? null : (
        <p role="alert" className={`rounded-xl p-4 ${paleta.error}`}>
          {error}
        </p>
      )}
      <div className={`hidden gap-3 px-4 text-xs font-semibold text-muted-foreground lg:grid ${columnasDeLaTabla}`} aria-hidden="true">
        <span>Fila</span>
        <span>Producto, IMEI o cantidad, sucursal y costo</span>
        <span>Estado</span>
      </div>
      {filas.length === 0 && !cargando ? <p className="rounded-xl bg-muted p-4 text-muted-foreground">{busqueda === "" ? "No hay filas con este filtro." : "Ninguna fila coincide con la búsqueda y el filtro."}</p> : null}
      <ul aria-label="Filas revisadas" aria-busy={cargando} className="flex flex-col gap-3">
        {filas.map((fila) => (
          <li key={`${fila.hoja}-${fila.numero}`} className="flex flex-col gap-2 rounded-xl bg-muted p-4">
            <div className={`grid gap-1 lg:items-center lg:gap-3 ${columnasDeLaTabla}`}>
              <div className="flex items-center justify-between gap-2 lg:block">
                <span className="font-semibold">Fila {fila.numero}</span>
                <span className="text-xs text-muted-foreground lg:hidden">{fila.hoja}</span>
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="font-medium wrap-break-word">{fila.valores.producto ?? "Sin producto"}</span>
                <span className="text-sm break-all text-muted-foreground">{identificador(fila)}</span>
                <span className="text-sm text-muted-foreground">{[nombresDeSucursal.get(fila.valores.sucursal ?? "") ?? fila.valores.sucursal ?? "", fila.valores.costo ?? ""].filter((texto) => texto !== "").join(" · ")}</span>
              </div>
              <Estado estado={fila.estado} />
            </div>
            {fila.problemas.length === 0 ? null : (
              <ul className="flex flex-col gap-1">
                {fila.problemas.map((problema) => (
                  <li key={`${problema.codigo}-${problema.mensaje}`} className={`rounded-lg px-3 py-2 text-sm ${problema.nivel === "error" ? paleta.error : paleta.aviso}`}>
                    <span className="font-semibold">{problema.nivel === "error" ? "Error: " : "Aviso: "}</span>
                    {problema.mensaje}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {filas.length < total ? (
        <Button variant="outline" className="w-full lg:w-auto lg:self-center" disabled={cargando} onClick={alVerMas}>
          Ver más ({total - filas.length} restantes)
        </Button>
      ) : null}
    </section>
  );
}
