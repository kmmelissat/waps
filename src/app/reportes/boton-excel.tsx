"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { descargarReporteDeVentas } from "@/servidor/acciones/reportes";
import { paleta } from "../_componentes/paleta";
import { estiloDeBotonDelPanel } from "../_componentes/panel/boton-del-panel";
import { descargarArchivo } from "../inventario/carga/descarga";

export function BotonExcel({ desde, hasta, sucursalId }: { readonly desde: string; readonly hasta: string; readonly sucursalId: string }) {
  const [descargando, setDescargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  async function descargar() {
    setDescargando(true);
    setAviso(null);
    try {
      const resultado = await descargarReporteDeVentas({ desde, hasta, ...(sucursalId === "" ? {} : { sucursalId }) });
      if (resultado.ok) {
        descargarArchivo(resultado.datos);
      } else {
        setAviso("No se pudo descargar el Excel. Inténtalo de nuevo.");
      }
    } catch {
      setAviso("No se pudo descargar el Excel. Inténtalo de nuevo.");
    } finally {
      setDescargando(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => void descargar()} disabled={descargando} className={estiloDeBotonDelPanel("borde", true)}>
        <Download aria-hidden="true" className="mr-2 size-4" />
        {descargando ? "Preparando…" : "Descargar Excel"}
      </button>
      <p role="status" className={`text-sm empty:hidden ${paleta.textoDeError}`}>
        {aviso}
      </p>
    </div>
  );
}
