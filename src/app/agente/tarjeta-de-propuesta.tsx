import { textosDeLaPantallaDelAgente as textos } from "@/config/textos-del-agente";
import { Tarjeta } from "../_componentes/panel/piezas";
import { DecidirPropuesta } from "./decidir-propuesta";

interface Detalle {
  readonly etiqueta: string;
  readonly valor: string;
}

interface PropuestaVisible {
  readonly id: string;
  readonly tipo: string;
  readonly tipoTexto: string;
  readonly estadoTexto: string;
  readonly titulo: string;
  readonly explicacion: string;
  readonly detalles: readonly Detalle[];
  readonly fecha: string;
  readonly resultado: string | null;
  readonly consecuencia: string | null;
}

export function TarjetaDePropuesta({ propuesta, abierta }: { readonly propuesta: PropuestaVisible; readonly abierta: boolean }) {
  return (
    <Tarjeta>
      <article aria-label={propuesta.titulo}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded-full bg-muted px-2.5 py-1">{propuesta.tipoTexto}</span>
          {abierta ? null : <span className="rounded-full bg-muted px-2.5 py-1">{propuesta.estadoTexto}</span>}
          <span className="ml-auto text-muted-foreground">{abierta ? `${textos.vence} ${propuesta.fecha}` : `${textos.decidida} ${propuesta.fecha}`}</span>
        </div>
        <h3 className="mt-3 text-lg font-bold tracking-tight break-words">{propuesta.titulo}</h3>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">{textos.porque}</p>
        <p className="mt-0.5 text-sm break-words">{propuesta.explicacion}</p>
        {propuesta.detalles.length === 0 ? null : (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {propuesta.detalles.map((detalle) => (
              <div key={detalle.etiqueta} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{detalle.etiqueta}</dt>
                <dd className="font-semibold tabular-nums break-words">{detalle.valor}</dd>
              </div>
            ))}
          </dl>
        )}
        {propuesta.resultado === null ? null : <p className="mt-3 text-sm text-muted-foreground">{propuesta.resultado}</p>}
        {abierta ? <DecidirPropuesta propuestaId={propuesta.id} esAviso={propuesta.tipo === "aviso"} consecuencia={propuesta.consecuencia} /> : null}
      </article>
    </Tarjeta>
  );
}
