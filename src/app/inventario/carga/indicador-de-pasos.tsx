import type { PasoDelAsistente } from "@/dominio/carga-asistente";

const pasos: readonly { readonly clave: PasoDelAsistente; readonly etiqueta: string }[] = [
  { clave: "archivo", etiqueta: "Archivo" },
  { clave: "columnas", etiqueta: "Columnas" },
  { clave: "revision", etiqueta: "Revisión" },
  { clave: "resultado", etiqueta: "Confirmar" },
];

export function IndicadorDePasos({ paso }: { readonly paso: PasoDelAsistente }) {
  const actual = pasos.findIndex((candidato) => candidato.clave === paso);
  return (
    <ol aria-label="Pasos" className="grid grid-cols-4 gap-2 text-xs font-semibold md:max-w-xl md:text-sm">
      {pasos.map((candidato, indice) => (
        <li
          key={candidato.clave}
          aria-current={indice === actual ? "step" : undefined}
          className={`flex flex-col gap-1.5 ${indice <= actual ? "text-foreground" : "text-muted-foreground"}`}
        >
          <span aria-hidden="true" className={`h-1 rounded-full ${indice <= actual ? "bg-primary" : "bg-border"}`} />
          <span>
            {indice + 1}. {candidato.etiqueta}
          </span>
        </li>
      ))}
    </ol>
  );
}
