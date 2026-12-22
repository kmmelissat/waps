"use client";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { descargarPlantillaDeCarga } from "@/servidor/acciones/carga";
import { Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";
import { Button } from "../../_componentes/ui/button";
import { descargarArchivo } from "./descarga";

interface Propiedades {
  readonly leyendo: string | null;
  readonly error: string | null;
  readonly yaCargado: { readonly nombreArchivo: string; readonly aplicadoEn: string | null } | null;
  readonly alElegir: (archivo: File) => void;
  readonly alCancelar: () => void;
}

const guia = [
  "Un archivo .xlsx con una hoja por categoría de producto.",
  "La primera fila de cada hoja trae los nombres de las columnas.",
  "Cada equipo va en su propia fila, con su identificador.",
  "Los montos con dos decimales, por ejemplo 410.00.",
  "La plantilla trae las columnas en el orden que espera la carga.",
];

function fechaLegible(texto: string | null): string {
  return texto === null ? "" : ` el ${new Date(texto).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" })}`;
}

export function PasoArchivo({ leyendo, error, yaCargado, alElegir, alCancelar }: Propiedades) {
  const entrada = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [bajandoPlantilla, setBajandoPlantilla] = useState(false);
  const [errorDePlantilla, setErrorDePlantilla] = useState<string | null>(null);

  function alSoltar(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault();
    setArrastrando(false);
    const archivo = evento.dataTransfer.files[0];
    if (archivo !== undefined && leyendo === null) {
      alElegir(archivo);
    }
  }

  async function bajarPlantilla() {
    setErrorDePlantilla(null);
    setBajandoPlantilla(true);
    try {
      const resultado = await descargarPlantillaDeCarga({});
      if (resultado.ok) {
        descargarArchivo(resultado.datos);
      } else {
        setErrorDePlantilla("No se pudo preparar la plantilla. Inténtalo de nuevo.");
      }
    } catch {
      setErrorDePlantilla("No se pudo preparar la plantilla. Inténtalo de nuevo.");
    } finally {
      setBajandoPlantilla(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <Tarjeta>
        <div
          onDragOver={(evento) => {
            evento.preventDefault();
            setArrastrando(true);
          }}
          onDragLeave={() => {
            setArrastrando(false);
          }}
          onDrop={alSoltar}
          className={`flex flex-col items-stretch gap-4 lg:items-center lg:rounded-xl lg:border-2 lg:border-dashed lg:px-6 lg:py-12 ${arrastrando ? "lg:border-primary lg:bg-muted" : "lg:border-border"}`}
        >
          <FileSpreadsheet aria-hidden="true" className="hidden size-10 text-muted-foreground lg:block" />
          <p className="hidden text-lg font-semibold lg:block">Suelta aquí tu archivo</p>
          <p className="hidden text-muted-foreground lg:block">o elígelo de tu computadora</p>
          <input
            ref={entrada}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(evento) => {
              const archivo = evento.target.files?.[0];
              evento.target.value = "";
              if (archivo !== undefined) {
                alElegir(archivo);
              }
            }}
          />
          <Button size="lg" className="w-full lg:w-auto" disabled={leyendo !== null} onClick={() => entrada.current?.click()}>
            Elegir archivo
          </Button>
        </div>
        {leyendo === null ? null : (
          <div role="status" className="mt-4 flex flex-col gap-3 rounded-xl bg-muted p-4">
            <p className="flex items-center gap-2 font-medium break-all">
              <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />
              Leyendo {leyendo}…
            </p>
            <Button variant="outline" onClick={alCancelar}>
              Cancelar
            </Button>
          </div>
        )}
        {error === null ? null : (
          <p role="alert" className={`mt-4 rounded-xl p-4 ${paleta.error}`}>
            {error}
          </p>
        )}
        {yaCargado === null ? null : (
          <p role="alert" className={`mt-4 rounded-xl p-4 ${paleta.aviso}`}>
            Este archivo ya se cargó{fechaLegible(yaCargado.aplicadoEn)} como «{yaCargado.nombreArchivo}». No se carga dos veces.
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2">
          <Button variant="outline" className="w-full lg:w-auto lg:self-start" disabled={bajandoPlantilla} onClick={() => void bajarPlantilla()}>
            <Download aria-hidden="true" />
            Descargar plantilla
          </Button>
          {errorDePlantilla === null ? null : (
            <p role="alert" className={`text-sm ${paleta.textoDeError}`}>
              {errorDePlantilla}
            </p>
          )}
        </div>
      </Tarjeta>
      <Tarjeta className="lg:hidden">
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Qué debe tener el archivo</summary>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
            {guia.map((linea) => (
              <li key={linea}>{linea}</li>
            ))}
          </ul>
        </details>
      </Tarjeta>
      <Tarjeta className="hidden lg:block">
        <h2 className="text-base font-bold">Qué debe tener el archivo</h2>
        <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-muted-foreground">
          {guia.map((linea) => (
            <li key={linea}>{linea}</li>
          ))}
        </ul>
      </Tarjeta>
    </div>
  );
}
