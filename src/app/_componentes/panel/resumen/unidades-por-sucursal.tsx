import { MapPin } from "lucide-react";
import { EncabezadoDeTarjeta, Tarjeta } from "../piezas";
import type { DatosDelResumen } from "./tipos";

export function UnidadesPorSucursal({ sucursales }: { readonly sucursales: DatosDelResumen["porSucursal"] }) {
  const ordenadas = [...sucursales].sort((a, b) => b.unidades - a.unidades);
  return (
    <section aria-labelledby="unidades-por-sucursal">
      <Tarjeta>
        <EncabezadoDeTarjeta titulo="Unidades por sucursal" idDelTitulo="unidades-por-sucursal" />
        <ul aria-label="Unidades por sucursal" className="grid gap-4">
          {ordenadas.map((sucursal) => (
            <li key={sucursal.id} className="grid gap-1.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{sucursal.nombre}</p>
                  {sucursal.direccion === null ? null : (
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                      {sucursal.direccion}
                    </p>
                  )}
                </div>
                <b className="font-semibold tabular-nums">{sucursal.unidades}</b>
              </div>
              <span className="h-1 overflow-hidden rounded-full bg-relleno" aria-hidden="true">
                <span className="block h-full rounded-full bg-barra" style={{ width: `${sucursal.nivel}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </Tarjeta>
    </section>
  );
}
