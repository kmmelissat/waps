import { paleta } from "../_componentes/paleta";
import { Tarjeta } from "../_componentes/panel/piezas";

interface DiaDeVista {
  readonly dia: string;
  readonly corto: string;
  readonly largo: string;
  readonly ventas: string;
  readonly ganancia: string;
  readonly altura: number;
}

export function VentasPorDia({ dias }: { readonly dias: readonly DiaDeVista[] }) {
  const mejor = dias.find((dia) => dia.altura === 100);
  const primero = dias[0];
  const ultimo = dias.at(-1);
  const apretado = dias.length > 62;
  return (
    <section aria-labelledby="ventas-por-dia">
      <Tarjeta>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="ventas-por-dia" className="text-sm font-semibold">
            Ventas por día
          </h2>
          {mejor === undefined ? null : (
            <p className="text-xs text-muted-foreground">
              Mejor día: {mejor.largo} · {mejor.ventas}
            </p>
          )}
        </div>
        {mejor === undefined ? (
          <p className="mt-4 rounded-xl bg-relleno-suave px-4 py-10 text-center text-sm text-muted-foreground">No hay ventas pagadas en estas fechas.</p>
        ) : (
          <>
            <ol className={`mt-4 flex h-44 items-end md:h-56 ${apretado ? "gap-px" : "gap-0.5 md:gap-1"}`} aria-label="Ventas por día">
              {dias.map((dia) => (
                <li key={dia.dia} className="flex h-full min-w-0 flex-1 items-end" title={`${dia.largo}: ${dia.ventas} · ganancia ${dia.ganancia}`}>
                  <span className="sr-only">
                    {dia.largo}: {dia.ventas}
                  </span>
                  <span className={`block w-full rounded-t-[3px] ${dia.altura === 100 ? paleta.dato : paleta.datoApagado}`} style={{ height: dia.altura === 0 ? "2px" : `${dia.altura}%` }} />
                </li>
              ))}
            </ol>
            <p className="mt-2 flex justify-between text-xs text-muted-foreground" aria-hidden="true">
              <span>{primero?.largo}</span>
              <span>{ultimo?.largo}</span>
            </p>
          </>
        )}
      </Tarjeta>
    </section>
  );
}
