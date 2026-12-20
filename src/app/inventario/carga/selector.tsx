"use client";

export interface OpcionDelSelector {
  readonly valor: string;
  readonly texto: string;
}

export function Selector({
  etiqueta,
  detalleOculto,
  etiquetaSoloEnCelular = false,
  valor,
  opciones,
  deshabilitado,
  alCambiar,
}: {
  readonly etiqueta: string;
  readonly detalleOculto?: string;
  readonly etiquetaSoloEnCelular?: boolean;
  readonly valor: string;
  readonly opciones: readonly OpcionDelSelector[];
  readonly deshabilitado: boolean;
  readonly alCambiar: (valor: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      <span className={etiquetaSoloEnCelular ? "lg:sr-only" : undefined}>{etiqueta}</span>
      {detalleOculto === undefined ? null : <span className="sr-only">{detalleOculto}</span>}
      <select
        value={valor}
        disabled={deshabilitado}
        onChange={(evento) => {
          alCambiar(evento.target.value);
        }}
        className="h-11 w-full rounded-xl border border-border bg-background px-3 text-base font-normal text-foreground disabled:opacity-60"
      >
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.texto}
          </option>
        ))}
      </select>
    </label>
  );
}
