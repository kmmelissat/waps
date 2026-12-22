"use client";
import { useEffect, useState } from "react";
import { resumenPorSucursalDeCarga } from "@/servidor/acciones/carga";
import { Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";
import type { DatosDeResumen } from "./tipos";

function cifras(equipos: number, unidades: number): string {
  return `${equipos} ${equipos === 1 ? "equipo" : "equipos"} · ${unidades} ${unidades === 1 ? "unidad" : "unidades"}`;
}

export function ResumenPorSucursal({ cargaId, version }: { readonly cargaId: string; readonly version: unknown }) {
  const [resumen, setResumen] = useState<DatosDeResumen | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let vigente = true;
    async function cargar() {
      setFallo(false);
      try {
        const resultado = await resumenPorSucursalDeCarga({ cargaId });
        if (!vigente) {
          return;
        }
        if (resultado.ok) {
          setResumen(resultado.datos);
        } else {
          setFallo(true);
        }
      } catch {
        if (vigente) {
          setFallo(true);
        }
      }
    }
    void cargar();
    return () => {
      vigente = false;
    };
  }, [cargaId, version]);

  return (
    <section aria-label="Resumen por sucursal y producto">
      <Tarjeta>
        <h2 className="text-base font-bold">Resumen por sucursal y producto</h2>
        {fallo ? (
          <p role="alert" className={`mt-3 rounded-xl p-3 text-sm ${paleta.error}`}>
            No se pudo calcular el resumen. Vuelve a las columnas y continúa de nuevo.
          </p>
        ) : resumen === null ? (
          <p role="status" className="mt-2 text-sm text-muted-foreground">
            Calculando…
          </p>
        ) : resumen.sucursales.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Ninguna fila entra todavía.</p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              {cifras(resumen.equipos, resumen.unidades)} · {resumen.costo} al costo
            </p>
            <ul aria-label="Totales por sucursal" className="mt-3 grid gap-3 xl:grid-cols-2 xl:items-start">
              {resumen.sucursales.map((sucursal) => (
                <li key={sucursal.codigo} className="flex min-w-0 flex-col gap-1 rounded-xl bg-muted p-4">
                  <h3 className="font-semibold">{sucursal.nombre}</h3>
                  <p className="text-sm text-muted-foreground">{cifras(sucursal.equipos, sucursal.unidades)}</p>
                  <p className="text-lg font-bold">{sucursal.costo}</p>
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">
                      Ver {sucursal.productos.length} {sucursal.productos.length === 1 ? "producto" : "productos"}
                    </summary>
                    <ul aria-label={`Productos de ${sucursal.nombre}`} className="flex flex-col gap-2">
                      {sucursal.productos.map((producto) => (
                        <li key={producto.sku} className="flex items-start justify-between gap-3 border-t pt-2 text-sm">
                          <span className="min-w-0">
                            <span className="block font-medium wrap-anywhere">{producto.nombre}</span>
                            <span className="block wrap-anywhere text-muted-foreground">
                              {producto.sku} · {producto.equipos > 0 ? `${producto.equipos} ${producto.equipos === 1 ? "equipo" : "equipos"}` : `${producto.unidades} ${producto.unidades === 1 ? "unidad" : "unidades"}`}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium">{producto.costo}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </>
        )}
      </Tarjeta>
    </section>
  );
}
