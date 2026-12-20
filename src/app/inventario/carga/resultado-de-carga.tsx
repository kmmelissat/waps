"use client";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { descargarErroresDeCarga } from "@/servidor/acciones/carga";
import { Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";
import { Button, buttonVariants } from "../../_componentes/ui/button";
import { descargarArchivo } from "./descarga";
import type { ResultadoGuardado } from "./tipos";

function plural(cantidad: number, singular: string, pluralizado: string): string {
  return `${cantidad} ${cantidad === 1 ? singular : pluralizado}`;
}

export function ResultadoDeCarga({ cargaId, resultado, alOtroArchivo }: { readonly cargaId: string; readonly resultado: ResultadoGuardado; readonly alOtroArchivo: () => void }) {
  const [bajando, setBajando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  async function bajarErrores() {
    setBajando(true);
    setAviso(null);
    try {
      const respuesta = await descargarErroresDeCarga({ cargaId });
      if (respuesta.ok) {
        descargarArchivo(respuesta.datos);
      } else {
        setAviso("No se pudo descargar el archivo de errores. Inténtalo de nuevo.");
      }
    } catch {
      setAviso("No se pudo descargar el archivo de errores. Inténtalo de nuevo.");
    } finally {
      setBajando(false);
    }
  }

  return (
    <Tarjeta>
      <div className="flex flex-col gap-4 lg:max-w-2xl">
        <CheckCircle2 aria-hidden="true" className="size-8 text-primary" />
        <h2 className="text-2xl font-bold">{resultado.entran === 1 ? "Se guardó 1 fila" : `Se guardaron ${resultado.entran} filas`}</h2>
        <p className="text-muted-foreground">
          {plural(resultado.equipos, "equipo", "equipos")} y {plural(resultado.porCantidad, "producto por cantidad", "productos por cantidad")}
          {resultado.productosCreados > 0 ? `. Se ${resultado.productosCreados === 1 ? "creó 1 producto nuevo" : `crearon ${resultado.productosCreados} productos nuevos`}.` : "."}
        </p>
        {resultado.noEntran > 0 ? (
          <div className="flex flex-col gap-2 rounded-xl bg-muted p-4">
            <p className="text-sm">{resultado.noEntran === 1 ? "1 fila quedó fuera. Descárgala para corregirla." : `${resultado.noEntran} filas quedaron fuera. Descárgalas para corregirlas.`}</p>
            <Button variant="outline" className="w-full lg:w-auto" disabled={bajando} onClick={() => void bajarErrores()}>
              Descargar errores
            </Button>
          </div>
        ) : null}
        {aviso === null ? null : (
          <p role="alert" className={`rounded-xl p-3 text-sm ${paleta.error}`}>
            {aviso}
          </p>
        )}
        <div className="flex flex-col gap-3 lg:flex-row">
          <Link href="/inventario" className={buttonVariants({ className: "w-full lg:w-auto" })}>
            Ver inventario
          </Link>
          <Button variant="outline" className="w-full lg:w-auto" onClick={alOtroArchivo}>
            Cargar otro archivo
          </Button>
        </div>
      </div>
    </Tarjeta>
  );
}
