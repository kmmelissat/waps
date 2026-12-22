import type { HojaDetallada } from "./tipos";

export function VistaPrevia({ hoja }: { readonly hoja: HojaDetallada }) {
  return (
    <section aria-label={`Vista previa de ${hoja.nombre}`} className="hidden min-w-0 flex-col gap-2 rounded-xl bg-background p-3 lg:flex">
      <h4 className="text-sm font-semibold">Primeras filas del archivo</h4>
      {hoja.primerasFilas.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay filas de datos.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {hoja.primerasFilas.map((fila) => (
            <li key={fila.numero} className="flex flex-col border-t pt-2">
              <span className="text-xs font-semibold text-muted-foreground">Fila {fila.numero}</span>
              <span className="text-sm wrap-anywhere">{fila.celdas.map((celda) => (celda.trim() === "" ? "—" : celda)).join(" · ")}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
