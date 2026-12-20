"use client";
import { useReducer, useRef, useState } from "react";
import { leerArchivoDeCarga } from "@/servidor/acciones/carga";
import { estadoInicialDelAsistente, reducirAsistente, type LecturaDelArchivo } from "@/dominio/carga-asistente";
import { IndicadorDePasos } from "./indicador-de-pasos";
import { PasoArchivo } from "./paso-archivo";
import { PasoColumnas } from "./paso-columnas";

const mensajesDeError: Readonly<Record<string, string>> = {
  no_es_xlsx: "Solo se aceptan archivos .xlsx. Si tu archivo es de otro tipo, ábrelo en Excel y guárdalo como .xlsx.",
  demasiado_grande: "El archivo pesa más de lo permitido. Divídelo en partes más chicas.",
  ilegible: "No pude leer el archivo. Revisa que no esté dañado ni protegido con clave.",
  no_autorizado: "Solo el dueño puede cargar inventario.",
  sin_sesion: "Tu sesión terminó. Vuelve a entrar.",
};

const mensajeGenerico = "No se pudo leer el archivo. Inténtalo de nuevo.";

function esXlsx(archivo: File): boolean {
  return archivo.name.toLowerCase().endsWith(".xlsx");
}

export function AsistenteDeCarga() {
  const [estado, enviar] = useReducer(reducirAsistente, estadoInicialDelAsistente);
  const [leyendo, setLeyendo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const vigente = useRef(0);

  async function leer(archivo: File) {
    setError(null);
    if (!esXlsx(archivo)) {
      setError(mensajesDeError.no_es_xlsx ?? mensajeGenerico);
      return;
    }
    const turno = ++vigente.current;
    setLeyendo(archivo.name);
    try {
      const datos = new FormData();
      datos.append("archivo", archivo);
      const resultado = await leerArchivoDeCarga(datos);
      if (turno !== vigente.current) {
        return;
      }
      if (!resultado.ok) {
        setError(mensajesDeError[resultado.detalle ?? resultado.error] ?? mensajeGenerico);
        return;
      }
      const lectura: LecturaDelArchivo = {
        nombreArchivo: resultado.datos.nombreArchivo,
        yaCargado: resultado.datos.yaCargado,
        hojas: resultado.datos.hojas.map((hoja) => ({ nombre: hoja.nombre, estado: hoja.estado, categoria: hoja.categoria, omitida: false })),
      };
      enviar({ tipo: "archivo_leido", lectura });
    } catch {
      if (turno === vigente.current) {
        setError(mensajeGenerico);
      }
    } finally {
      if (turno === vigente.current) {
        setLeyendo(null);
      }
    }
  }

  function cancelar() {
    vigente.current += 1;
    setLeyendo(null);
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <IndicadorDePasos paso={estado.paso} />
      {estado.paso === "columnas" && estado.lectura !== null ? (
        <PasoColumnas lectura={estado.lectura} alCambiarArchivo={() => {
            enviar({ tipo: "volver" });
          }}
        />
      ) : (
        <PasoArchivo leyendo={leyendo} error={error} yaCargado={estado.lectura?.yaCargado ?? null} alElegir={(archivo) => void leer(archivo)} alCancelar={cancelar} />
      )}
    </div>
  );
}
