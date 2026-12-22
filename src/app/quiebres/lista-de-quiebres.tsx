import { CircleCheck, CircleHelp, Clock, PackageX, TriangleAlert, type LucideIcon } from "lucide-react";
import { etiquetasDeCifrasDeQuiebres, textosDeLaPantallaDeQuiebres } from "@/config/quiebres";
import { coloresDeEstadoDeQuiebre } from "../_componentes/paleta";

export interface FilaDeQuiebreEnPantalla {
  readonly productoId: string;
  readonly producto: string;
  readonly sku: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly disponible: number;
  readonly estado: string;
  readonly estadoTexto: string;
  readonly diasQueAlcanza: number | null;
  readonly puntoDeReorden: number | null;
  readonly cantidadSugerida: number;
}

const iconos: Readonly<Record<string, LucideIcon>> = {
  quebrado: PackageX,
  reponer_ya: TriangleAlert,
  por_reponer: Clock,
  bien: CircleCheck,
  sin_historial: CircleHelp,
};

function textoDeDias(dias: number | null): string {
  if (dias === null) return textosDeLaPantallaDeQuiebres.sinDatosDeDias;
  return dias === 1 ? "1 día" : `${dias} días`;
}

function textoDeUnidades(valor: number | null): string {
  return valor === null ? textosDeLaPantallaDeQuiebres.sinDatosDeDias : String(valor);
}

function InsigniaDeQuiebre({ estado, texto }: { readonly estado: string; readonly texto: string }) {
  const estilo = coloresDeEstadoDeQuiebre[estado] ?? { fondo: "bg-muted text-foreground", punto: "bg-muted-foreground" };
  const Icono = iconos[estado] ?? CircleHelp;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${estilo.fondo}`}>
      <Icono aria-hidden="true" className="size-3.5" />
      {texto}
    </span>
  );
}

function Cifra({ etiqueta, valor }: { readonly etiqueta: string; readonly valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground lg:sr-only">{etiqueta}</dt>
      <dd className="font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

export function ListaDeQuiebres({ filas }: { readonly filas: readonly FilaDeQuiebreEnPantalla[] }) {
  return (
    <div className="mt-4">
      <div aria-hidden="true" className="hidden grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_repeat(4,minmax(0,1fr))] gap-4 px-5 pb-2 text-xs font-semibold text-muted-foreground lg:grid">
        <span>Producto</span>
        <span>Estado</span>
        <span>{etiquetasDeCifrasDeQuiebres.disponible}</span>
        <span>{etiquetasDeCifrasDeQuiebres.alcanza}</span>
        <span>{etiquetasDeCifrasDeQuiebres.reorden}</span>
        <span>{etiquetasDeCifrasDeQuiebres.sugerida}</span>
      </div>
      <ul aria-label={textosDeLaPantallaDeQuiebres.lista} className="grid gap-3">
        {filas.map((fila) => (
          <li
            key={`${fila.productoId}-${fila.sucursalId}`}
            className="rounded-xl border border-border bg-white p-4 lg:grid lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_repeat(4,minmax(0,1fr))] lg:items-center lg:gap-4 lg:px-5"
          >
            <div className="flex items-start justify-between gap-3 lg:block">
              <div className="min-w-0">
                <p className="font-semibold break-words">{fila.producto}</p>
                <p data-sucursal className="mt-0.5 text-sm text-muted-foreground">
                  {fila.sucursal}
                </p>
              </div>
              <div className="shrink-0 lg:hidden">
                <InsigniaDeQuiebre estado={fila.estado} texto={fila.estadoTexto} />
              </div>
            </div>
            <div className="hidden lg:block">
              <InsigniaDeQuiebre estado={fila.estado} texto={fila.estadoTexto} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm lg:contents">
              <Cifra etiqueta={etiquetasDeCifrasDeQuiebres.disponible} valor={String(fila.disponible)} />
              <Cifra etiqueta={etiquetasDeCifrasDeQuiebres.alcanza} valor={textoDeDias(fila.diasQueAlcanza)} />
              <Cifra etiqueta={etiquetasDeCifrasDeQuiebres.reorden} valor={textoDeUnidades(fila.puntoDeReorden)} />
              <Cifra etiqueta={etiquetasDeCifrasDeQuiebres.sugerida} valor={String(fila.cantidadSugerida)} />
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
