"use client";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { FiltrosDelMercado } from "@/dominio/mercado";
import { alternar, cantidadDeFiltros, enlaceDelMercado, sinFiltros } from "./enlace-del-mercado";

export interface OpcionDeFiltro {
  readonly valor: string;
  readonly nombre: string;
  readonly cantidad: number;
}

export interface FacetasParaElPanel {
  readonly categorias: readonly OpcionDeFiltro[];
  readonly marcas: readonly OpcionDeFiltro[];
  readonly capacidades: readonly OpcionDeFiltro[];
  readonly nuevo: number;
  readonly usado: number;
  readonly credito: number;
  readonly oferta: number;
  readonly hoy: number;
}

type Cambios = Partial<FiltrosDelMercado>;

function Opcion({
  marcada,
  cantidad,
  cambios,
  ir,
  children,
}: {
  readonly marcada: boolean;
  readonly cantidad: number;
  readonly cambios: Cambios;
  readonly ir: (cambios: Cambios) => void;
  readonly children: React.ReactNode;
}) {
  const apagada = cantidad === 0 && !marcada;
  return (
    <label className={`flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 text-[15px] transition-colors duration-150 lg:min-h-9 lg:text-[14px] ${apagada ? "cursor-not-allowed opacity-40" : "cursor-pointer hover:bg-(--tienda-lienzo)"}`}>
      <input
        type="checkbox"
        checked={marcada}
        disabled={apagada}
        onChange={() => {
          ir(cambios);
        }}
        className="size-[18px] shrink-0 accent-(--tienda-marca-texto)"
      />
      <span className={`min-w-0 flex-1 truncate ${marcada ? "font-semibold" : ""}`}>{children}</span>
      <span className="text-[12px] text-muted-foreground tabular-nums">{cantidad}</span>
    </label>
  );
}

function Grupo({ titulo, children }: { readonly titulo: string; readonly children: React.ReactNode }) {
  return (
    <details open className="group border-b border-foreground/8 py-0.5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[15px] font-semibold lg:min-h-10 [&::-webkit-details-marker]:hidden">
        {titulo}
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="pb-2.5">{children}</div>
    </details>
  );
}

const campoDePrecio = "min-h-11 w-full min-w-0 rounded-lg bg-(--tienda-lienzo) px-3 text-[14px] outline-none focus-visible:ring-2 focus-visible:ring-(--tienda-marca) lg:min-h-10";

function Contenido({ filtros, facetas, hayCredito }: { readonly filtros: FiltrosDelMercado; readonly facetas: FacetasParaElPanel; readonly hayCredito: boolean }) {
  const router = useRouter();
  const [, iniciar] = useTransition();
  const id = useId();
  const [minimo, setMinimo] = useState(filtros.precioMinCentavos === null ? "" : String(filtros.precioMinCentavos / 100));
  const [maximo, setMaximo] = useState(filtros.precioMaxCentavos === null ? "" : String(filtros.precioMaxCentavos / 100));
  const ir = (cambios: Cambios) => {
    iniciar(() => {
      router.push(enlaceDelMercado(filtros, cambios), { scroll: false });
    });
  };
  const aplicarPrecio = (evento: React.SyntheticEvent) => {
    evento.preventDefault();
    const leido = (texto: string) => (/^\d{1,6}$/.test(texto.trim()) ? Number(texto.trim()) * 100 : null);
    ir({ precioMinCentavos: leido(minimo), precioMaxCentavos: leido(maximo) });
  };
  const borrarTodo = () => {
    ir({ ...sinFiltros(filtros), texto: filtros.texto });
  };
  const activos = cantidadDeFiltros(filtros);
  return (
    <div>
      <div className="flex min-h-11 items-center justify-between">
        <h2 className="text-[17px] font-bold tracking-[-0.02em]">Filtros</h2>
        {activos === 0 ? null : (
          <button type="button" onClick={borrarTodo} className="min-h-11 text-[14px] font-medium text-(--marca-enlace) hover:underline">
            Borrar todo ({activos})
          </button>
        )}
      </div>

      <Grupo titulo="Precio">
        <form onSubmit={aplicarPrecio} className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`${id}-min`}>
            Precio mínimo
          </label>
          <input
            id={`${id}-min`}
            inputMode="numeric"
            placeholder="Mín $"
            value={minimo}
            onChange={(evento) => {
              setMinimo(evento.target.value);
            }}
            className={campoDePrecio}
          />
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <label className="sr-only" htmlFor={`${id}-max`}>
            Precio máximo
          </label>
          <input
            id={`${id}-max`}
            inputMode="numeric"
            placeholder="Máx $"
            value={maximo}
            onChange={(evento) => {
              setMaximo(evento.target.value);
            }}
            className={campoDePrecio}
          />
          <button type="submit" className="min-h-11 shrink-0 rounded-lg bg-primary px-4 text-[14px] font-semibold text-primary-foreground transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.97] lg:min-h-10">
            Ir
          </button>
        </form>
      </Grupo>

      <Grupo titulo="Estado">
        <Opcion marcada={filtros.condicion === "nuevo"} cantidad={facetas.nuevo} cambios={{ condicion: filtros.condicion === "nuevo" ? null : "nuevo" }} ir={ir}>
          Brand new
        </Opcion>
        <Opcion marcada={filtros.condicion === "usado"} cantidad={facetas.usado} cambios={{ condicion: filtros.condicion === "usado" ? null : "usado" }} ir={ir}>
          Like new
        </Opcion>
      </Grupo>

      <Grupo titulo="Ofertas y pago">
        <Opcion marcada={filtros.oferta} cantidad={facetas.oferta} cambios={{ oferta: !filtros.oferta }} ir={ir}>
          En oferta
        </Opcion>
        {hayCredito ? (
          <Opcion marcada={filtros.credito} cantidad={facetas.credito} cambios={{ credito: !filtros.credito }} ir={ir}>
            Con crédito
          </Opcion>
        ) : null}
      </Grupo>

      <Grupo titulo="Marca">
        {facetas.marcas.map((marca) => (
          <Opcion key={marca.valor} marcada={filtros.marcas.includes(marca.valor)} cantidad={marca.cantidad} cambios={{ marcas: alternar(filtros.marcas, marca.valor) }} ir={ir}>
            {marca.nombre}
          </Opcion>
        ))}
      </Grupo>

      <Grupo titulo="Categoría">
        {facetas.categorias.map((categoria) => (
          <Opcion key={categoria.valor} marcada={filtros.categorias.includes(categoria.valor)} cantidad={categoria.cantidad} cambios={{ categorias: alternar(filtros.categorias, categoria.valor) }} ir={ir}>
            {categoria.nombre}
          </Opcion>
        ))}
      </Grupo>

      {facetas.capacidades.length === 0 ? null : (
        <Grupo titulo="Capacidad">
          {facetas.capacidades.map((capacidad) => (
            <Opcion key={capacidad.valor} marcada={filtros.capacidades.includes(capacidad.valor)} cantidad={capacidad.cantidad} cambios={{ capacidades: alternar(filtros.capacidades, capacidad.valor) }} ir={ir}>
              {capacidad.nombre}
            </Opcion>
          ))}
        </Grupo>
      )}

      <Grupo titulo="Disponibilidad">
        <Opcion marcada={filtros.soloHoy} cantidad={facetas.hoy} cambios={{ soloHoy: !filtros.soloHoy }} ir={ir}>
          Disponible hoy
        </Opcion>
      </Grupo>
    </div>
  );
}

export function PanelDeFiltros(props: { readonly filtros: FiltrosDelMercado; readonly facetas: FacetasParaElPanel; readonly hayCredito: boolean }) {
  const activos = cantidadDeFiltros(props.filtros);
  return (
    <>
      <details className="group/panel rounded-[22px] bg-(--tienda-lienzo) px-4 lg:hidden">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            Filtros{activos === 0 ? "" : ` (${activos})`}
          </span>
          <ChevronDown aria-hidden="true" className="size-5 text-muted-foreground transition-transform duration-200 group-open/panel:rotate-180" />
        </summary>
        <div className="pb-3">
          <Contenido {...props} />
        </div>
      </details>
      <aside aria-label="Filtros" className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:pr-3 lg:[scrollbar-width:thin]">
        <Contenido {...props} />
      </aside>
    </>
  );
}
