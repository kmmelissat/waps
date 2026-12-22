import { ChevronRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { paleta } from "../../paleta";
import { Tarjeta } from "../piezas";
import type { DatosDelResumen } from "./tipos";

function Cifra({ etiqueta, valor, nota }: { readonly etiqueta: string; readonly valor: string | number; readonly nota: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0 not-first:border-t not-first:border-border">
      <div className="min-w-0">
        <dt className="font-medium">{etiqueta}</dt>
        <dd className="text-xs text-muted-foreground">{nota}</dd>
      </div>
      <p className="shrink-0 text-lg font-semibold tabular-nums">{valor}</p>
    </div>
  );
}

export function VentasDelMes({ resumen, conReportes = false }: { readonly resumen: DatosDelResumen; readonly conReportes?: boolean }) {
  const { ventas } = resumen;
  const sube = ventas.variacion !== null && ventas.variacion >= 0;
  return (
    <section aria-labelledby="ventas-del-mes">
      <Tarjeta>
        <h2 id="ventas-del-mes" className="text-sm text-muted-foreground">
          Ventas del mes
        </h2>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{ventas.mes}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {ventas.variacion === null ? (
            `Sin ventas del ${ventas.periodoComparado} para comparar`
          ) : (
            <>
              <span className={`inline-flex h-5 items-center gap-1 rounded-full px-2 font-medium ${sube ? paleta.exito : paleta.error}`}>
                {sube ? <TrendingUp aria-hidden="true" className="size-3" /> : <TrendingDown aria-hidden="true" className="size-3" />}
                {sube ? "+" : ""}
                {ventas.variacion} %
              </span>
              frente al {ventas.periodoComparado}
            </>
          )}
        </p>

        <div className="mt-6 flex items-baseline justify-between text-sm">
          <h3 className="font-semibold">Últimos 7 días</h3>
          <span className="text-muted-foreground">{ventas.semana}</span>
        </div>
        <ol className="mt-4 flex h-32 items-end gap-2" aria-label="Ventas por día">
          {ventas.dias.map((dia) => (
            <li key={dia.dia} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 text-xs text-muted-foreground" title={dia.total}>
              {dia.esHoy ? <span className="font-medium text-foreground">{dia.corto}</span> : <span className="sr-only">{dia.corto}</span>}
              <span className={`block w-full rounded-t-md rounded-b-sm ${dia.esHoy ? paleta.dato : paleta.datoApagado}`} style={{ height: `${dia.altura * 0.8}%` }} />
            </li>
          ))}
        </ol>
        <ol className="mt-2 flex gap-2" aria-hidden="true">
          {ventas.dias.map((dia) => (
            <li key={dia.dia} className="flex-1 text-center text-xs text-muted-foreground">
              {dia.etiqueta}
            </li>
          ))}
        </ol>

        <dl className="mt-6 border-t border-border pt-4">
          <Cifra etiqueta="Valor en inventario" valor={resumen.valorEnInventario} nota={`A costo · ${resumen.unidades.toLocaleString("en-US")} unidades`} />
          <Cifra etiqueta="Por agotarse" valor={resumen.porAgotarse} nota={`Quedan ${resumen.umbral} o menos`} />
          <Cifra etiqueta="Sin existencias" valor={resumen.agotados} nota="Productos agotados" />
        </dl>
        {conReportes ? (
          <Link href="/reportes" className="mt-2 -mb-3 inline-flex min-h-11 items-center gap-0.5 rounded-[8px] text-sm font-medium text-foreground transition-colors hover:text-muted-foreground">
            Ver reportes de ventas
            <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        ) : null}
      </Tarjeta>
    </section>
  );
}
