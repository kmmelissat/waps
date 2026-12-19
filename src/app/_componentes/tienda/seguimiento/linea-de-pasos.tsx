import { Check } from "lucide-react";

export interface PasoParaMostrar {
  readonly etiqueta: string;
  readonly situacion: "hecho" | "actual" | "pendiente";
}

const textoDeSituacion = { hecho: "Hecho", actual: "Ahora", pendiente: "Pendiente" } as const;

export function LineaDePasos({ pasos }: { readonly pasos: readonly PasoParaMostrar[] }) {
  return (
    <ol aria-label="Pasos del pedido" className="grid gap-0 lg:grid-flow-col lg:auto-cols-fr">
      {pasos.map((paso, indice) => {
        const ultimo = indice === pasos.length - 1;
        return (
          <li key={paso.etiqueta} aria-current={paso.situacion === "actual" ? "step" : undefined} className="relative flex min-h-11 gap-4 lg:block lg:pr-4">
            <span className="relative flex flex-col items-center lg:block">
              <span
                aria-hidden="true"
                className={`flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                  paso.situacion === "hecho"
                    ? "border-foreground bg-foreground text-background"
                    : paso.situacion === "actual"
                      ? "border-foreground bg-background text-foreground"
                      : "border-border bg-background text-muted-foreground"
                }`}
              >
                {paso.situacion === "hecho" ? <Check className="size-4" /> : String(indice + 1)}
              </span>
              {ultimo ? null : (
                <span aria-hidden="true" className={`mt-1 w-0.5 flex-1 lg:absolute lg:left-10 lg:right-2 lg:top-4 lg:mt-0 lg:h-0.5 lg:w-auto lg:flex-none ${paso.situacion === "hecho" ? "bg-foreground" : "bg-border"}`} />
              )}
            </span>
            <span className={`grid content-start lg:mt-3 lg:pb-0 ${ultimo ? "" : "pb-6"}`}>
              <b className={`text-base font-semibold ${paso.situacion === "pendiente" ? "text-muted-foreground" : ""}`}>{paso.etiqueta}</b>
              <span className="text-sm text-muted-foreground">{textoDeSituacion[paso.situacion]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
