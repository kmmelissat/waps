import { paleta } from "../_componentes/paleta";
import { Tarjeta } from "../_componentes/panel/piezas";

export interface FilaDeVista {
  readonly clave: string;
  readonly nombre: string;
  readonly sku: string;
  readonly ventas: string;
  readonly costo: string;
  readonly ganancia: string;
  readonly margen: string;
  readonly unidades: number;
  readonly parte: number;
  readonly enPerdida: boolean;
}

export function Cifra({ etiqueta, valor, nota, alerta = false }: { readonly etiqueta: string; readonly valor: string; readonly nota?: string; readonly alerta?: boolean }) {
  return (
    <Tarjeta className="min-w-0">
      <dt className="text-sm text-muted-foreground">{etiqueta}</dt>
      <dd className={`mt-1 truncate text-xl font-semibold tracking-tight tabular-nums sm:text-2xl md:text-3xl ${alerta ? paleta.textoDeError : ""}`}>{valor}</dd>
      {nota === undefined ? null : <dd className="mt-1 text-xs text-muted-foreground">{nota}</dd>}
    </Tarjeta>
  );
}

export function SinDatos({ texto }: { readonly texto: string }) {
  return <p className="rounded-xl bg-relleno-suave px-4 py-6 text-center text-sm text-muted-foreground">{texto}</p>;
}

export function ListaConBarras({ titulo, id, filas, vacio }: { readonly titulo: string; readonly id: string; readonly filas: readonly FilaDeVista[]; readonly vacio: string }) {
  return (
    <section aria-labelledby={id}>
      <Tarjeta>
        <h2 id={id} className="mb-4 text-sm font-semibold">
          {titulo}
        </h2>
        {filas.length === 0 ? (
          <SinDatos texto={vacio} />
        ) : (
          <ul className="flex flex-col">
            {filas.map((fila) => (
              <li key={fila.clave} className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-medium">{fila.nombre}</p>
                  <p className="shrink-0 font-semibold tabular-nums">{fila.ventas}</p>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-relleno-suave" aria-hidden="true">
                  <span className={`block h-full rounded-full ${paleta.dato}`} style={{ width: `${fila.parte}%` }} />
                </div>
                <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                  <span>{fila.unidades.toLocaleString("en-US")} uds</span>
                  <span className={fila.enPerdida ? paleta.textoDeError : ""}>Ganancia {fila.ganancia}</span>
                  <span className={fila.enPerdida ? paleta.textoDeError : ""}>Margen {fila.margen}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>
    </section>
  );
}

export function ListaDeRanking({ titulo, id, filas, vacio }: { readonly titulo: string; readonly id: string; readonly filas: readonly FilaDeVista[]; readonly vacio: string }) {
  return (
    <section aria-labelledby={id}>
      <Tarjeta>
        <h2 id={id} className="mb-4 text-sm font-semibold">
          {titulo}
        </h2>
        {filas.length === 0 ? (
          <SinDatos texto={vacio} />
        ) : (
          <ol className="flex flex-col">
            {filas.map((fila, indice) => (
              <li key={fila.clave} className="flex items-center gap-3 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-relleno-suave text-xs font-semibold tabular-nums">{indice + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{fila.nombre}</p>
                  <p className="truncate text-xs text-muted-foreground">{fila.sku}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">{fila.unidades.toLocaleString("en-US")} uds</p>
                  <p className="text-xs text-muted-foreground tabular-nums">{fila.ventas}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Tarjeta>
    </section>
  );
}

const columnasDeLaTabla = "md:grid-cols-[minmax(0,1fr)_5rem_7rem_7rem_5rem]";

export function TablaDeProductos({ filas, total }: { readonly filas: readonly FilaDeVista[]; readonly total: number }) {
  return (
    <section aria-labelledby="por-producto">
      <Tarjeta>
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="por-producto" className="text-sm font-semibold">
            Por producto
          </h2>
          {total > filas.length ? <span className="text-xs text-muted-foreground">Los {filas.length} primeros de {total}. Todos van en el Excel.</span> : null}
        </div>
        {filas.length === 0 ? (
          <SinDatos texto="No hay ventas de productos en estas fechas." />
        ) : (
          <div role="table" aria-label="Ventas por producto">
            <div role="row" className={`hidden gap-4 border-b border-border pb-2 text-xs text-muted-foreground md:grid ${columnasDeLaTabla}`}>
              <span role="columnheader">Producto</span>
              <span role="columnheader" className="text-right">
                Unidades
              </span>
              <span role="columnheader" className="text-right">
                Ventas
              </span>
              <span role="columnheader" className="text-right">
                Ganancia
              </span>
              <span role="columnheader" className="text-right">
                Margen
              </span>
            </div>
            {filas.map((fila) => (
              <div key={fila.clave} role="row" className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-t border-border py-3 first:border-t-0 md:items-center md:border-t-0 md:border-b md:py-2.5 md:last:border-b-0 ${columnasDeLaTabla}`}>
                <div role="cell" className="min-w-0">
                  <p className="truncate font-medium">{fila.nombre}</p>
                  <p className="truncate text-xs text-muted-foreground">{fila.sku}</p>
                </div>
                <p role="cell" className="text-right font-semibold tabular-nums md:order-3 md:font-normal">
                  {fila.ventas}
                </p>
                <div className="col-span-2 flex flex-wrap gap-x-3 text-xs text-muted-foreground md:contents">
                  <span role="cell" className="md:order-2 md:text-right md:text-sm md:text-foreground md:tabular-nums">
                    {fila.unidades.toLocaleString("en-US")} uds
                  </span>
                  <span role="cell" className={`md:order-4 md:text-right md:text-sm md:tabular-nums ${fila.enPerdida ? paleta.textoDeError : "md:text-foreground"}`}>
                    <span className="md:hidden">Ganancia </span>
                    {fila.ganancia}
                  </span>
                  <span role="cell" className={`md:order-5 md:text-right md:text-sm md:tabular-nums ${fila.enPerdida ? paleta.textoDeError : "md:text-foreground"}`}>
                    <span className="md:hidden">Margen </span>
                    {fila.margen}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Tarjeta>
    </section>
  );
}
