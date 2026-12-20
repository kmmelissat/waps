"use client";
import { useCallback, useReducer, useRef, useState } from "react";
import { leerArchivoDeCarga } from "@/servidor/acciones/carga";
import { bloqueoDeAvance, estadoInicialDelAsistente, reducirAsistente, type RevisionDeLaCarga } from "@/dominio/carga-asistente";
import { IndicadorDePasos } from "./indicador-de-pasos";
import { PasoArchivo } from "./paso-archivo";
import { PasoColumnas, valorOmitir } from "./paso-columnas";
import { RevisionDeCarga } from "./revision-de-carga";
import { ResultadoDeCarga } from "./resultado-de-carga";
import { eleccionesParaElServidor, lecturaParaElAsistente, type DatosDeLectura, type EleccionesDelDueno, type ResultadoGuardado } from "./tipos";

const mensajesDeError: Readonly<Record<string, string>> = {
  no_es_xlsx: "Solo se aceptan archivos .xlsx. Si tu archivo es de otro tipo, ábrelo en Excel y guárdalo como .xlsx.",
  demasiado_grande: "El archivo pesa más de lo permitido. Divídelo en partes más chicas.",
  ilegible: "No pude leer el archivo. Revisa que no esté dañado ni protegido con clave.",
  no_autorizado: "Solo el dueño puede cargar inventario.",
  sin_sesion: "Tu sesión terminó. Vuelve a entrar.",
};

const mensajeGenerico = "No se pudo leer el archivo. Inténtalo de nuevo.";
const mensajeAlReleer = "No se pudo aplicar el cambio. Inténtalo de nuevo.";

function esXlsx(archivo: File): boolean {
  return archivo.name.toLowerCase().endsWith(".xlsx");
}

export function AsistenteDeCarga() {
  const [estado, enviar] = useReducer(reducirAsistente, estadoInicialDelAsistente);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [datos, setDatos] = useState<DatosDeLectura | null>(null);
  const [elecciones, setElecciones] = useState<EleccionesDelDueno>({});
  const [omitidas, setOmitidas] = useState<ReadonlySet<string>>(new Set());
  const [leyendo, setLeyendo] = useState<string | null>(null);
  const [releyendo, setReleyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardada, setGuardada] = useState<{ readonly cargaId: string; readonly resumen: ResultadoGuardado } | null>(null);
  const vigente = useRef(0);

  async function leer(elegido: File) {
    setError(null);
    if (!esXlsx(elegido)) {
      setError(mensajesDeError.no_es_xlsx ?? mensajeGenerico);
      return;
    }
    const turno = ++vigente.current;
    setLeyendo(elegido.name);
    try {
      const formulario = new FormData();
      formulario.append("archivo", elegido);
      const resultado = await leerArchivoDeCarga(formulario);
      if (turno !== vigente.current) {
        return;
      }
      if (!resultado.ok) {
        setError(mensajesDeError[resultado.detalle ?? resultado.error] ?? mensajeGenerico);
        return;
      }
      setArchivo(elegido);
      setDatos(resultado.datos);
      setElecciones({});
      setOmitidas(new Set());
      enviar({ tipo: "archivo_leido", lectura: lecturaParaElAsistente(resultado.datos, new Set()) });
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

  async function releer(nuevas: EleccionesDelDueno, nuevasOmitidas: ReadonlySet<string>) {
    if (archivo === null || datos === null) {
      return;
    }
    setError(null);
    const turno = ++vigente.current;
    setReleyendo(true);
    try {
      const formulario = new FormData();
      formulario.append("archivo", archivo);
      formulario.append("elecciones", eleccionesParaElServidor(datos, nuevas));
      const resultado = await leerArchivoDeCarga(formulario);
      if (turno !== vigente.current) {
        return;
      }
      if (!resultado.ok) {
        setError(mensajesDeError[resultado.detalle ?? resultado.error] ?? mensajeAlReleer);
        return;
      }
      setDatos(resultado.datos);
      setElecciones(nuevas);
      setOmitidas(nuevasOmitidas);
      enviar({ tipo: "archivo_leido", lectura: lecturaParaElAsistente(resultado.datos, nuevasOmitidas) });
    } catch {
      if (turno === vigente.current) {
        setError(mensajeAlReleer);
      }
    } finally {
      if (turno === vigente.current) {
        setReleyendo(false);
      }
    }
  }

  function elegirCategoria(hoja: string, valor: string) {
    if (valor === valorOmitir) {
      const nuevasOmitidas = new Set(omitidas).add(hoja);
      setOmitidas(nuevasOmitidas);
      if (datos !== null) {
        enviar({ tipo: "archivo_leido", lectura: lecturaParaElAsistente(datos, nuevasOmitidas) });
      }
      return;
    }
    const nuevasOmitidas = new Set(omitidas);
    nuevasOmitidas.delete(hoja);
    void releer({ ...elecciones, [hoja]: { categoria: valor === "" ? null : valor } }, nuevasOmitidas);
  }

  function cambiarColumna(hoja: string, indice: number, clave: string | null) {
    const actual = datos?.hojas.find((candidata) => candidata.nombre === hoja);
    if (actual === undefined) {
      return;
    }
    const columnas = actual.columnas.map((columna) => (columna.indice === indice ? clave : columna.clave));
    void releer({ ...elecciones, [hoja]: { categoria: actual.categoria, columnas } }, omitidas);
  }

  const alRevisar = useCallback((revision: RevisionDeLaCarga) => {
    enviar({ tipo: "revision_lista", revision });
  }, []);

  const volverALasColumnas = useCallback(() => {
    enviar({ tipo: "volver" });
  }, []);

  function cambiarArchivo() {
    vigente.current += 1;
    setArchivo(null);
    setDatos(null);
    setElecciones({});
    setOmitidas(new Set());
    setReleyendo(false);
    setError(null);
    setGuardada(null);
    enviar({ tipo: "reiniciar" });
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <IndicadorDePasos paso={estado.paso} />
      {estado.paso === "columnas" && datos !== null ? (
        <PasoColumnas
          datos={datos}
          omitidas={omitidas}
          bloqueo={bloqueoDeAvance(estado)}
          ocupado={releyendo}
          error={error}
          alElegirCategoria={elegirCategoria}
          alCambiarColumna={cambiarColumna}
          alCambiarArchivo={cambiarArchivo}
          alContinuar={() => {
            enviar({ tipo: "continuar" });
          }}
        />
      ) : estado.paso === "revision" && archivo !== null && datos !== null ? (
        <RevisionDeCarga
          archivo={archivo}
          datos={datos}
          omitidas={omitidas}
          confirmando={estado.confirmando}
          alRevisar={alRevisar}
          alVolver={volverALasColumnas}
          alConfirmar={() => {
            enviar({ tipo: "confirmar" });
          }}
          alGuardada={(cargaId, resumen) => {
            setGuardada({ cargaId, resumen });
            enviar({ tipo: "confirmada" });
          }}
          alFallarAlGuardar={() => {
            enviar({ tipo: "confirmacion_fallida" });
          }}
        />
      ) : estado.paso === "resultado" && guardada !== null ? (
        <ResultadoDeCarga cargaId={guardada.cargaId} resultado={guardada.resumen} alOtroArchivo={cambiarArchivo} />
      ) : (
        <PasoArchivo leyendo={leyendo} error={error} yaCargado={estado.lectura?.yaCargado ?? null} alElegir={(elegido) => void leer(elegido)} alCancelar={cancelar} />
      )}
    </div>
  );
}
