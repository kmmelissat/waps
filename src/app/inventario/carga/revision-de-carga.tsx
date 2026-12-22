"use client";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { aceptarSucursalesDeCarga, confirmarCarga, descargarErroresDeCarga, filasDeCarga, previsualizarCarga } from "@/servidor/acciones/carga";
import type { RevisionDeLaCarga } from "@/dominio/carga-asistente";
import { Tarjeta } from "../../_componentes/panel/piezas";
import { paleta } from "../../_componentes/paleta";
import { Button } from "../../_componentes/ui/button";
import { descargarArchivo } from "./descarga";
import { FilasDeCarga } from "./filas-de-carga";
import { ResumenPorSucursal } from "./resumen-por-sucursal";
import { eleccionesParaRevisar, type DatosDeLectura, type DatosDeRevision, type FilaRevisada, type FiltroDeFilas, type ResultadoGuardado } from "./tipos";

const porPagina = 20;

const mensajesDeError: Readonly<Record<string, string>> = {
  no_autorizado: "Solo el dueño puede cargar inventario.",
  sin_sesion: "Tu sesión terminó. Vuelve a entrar.",
  demasiado_grande: "El archivo pesa más de lo permitido. Divídelo en partes más chicas.",
  ya_cargado: "Este archivo ya se cargó. No hay nada más que guardar; revisa el inventario.",
  hoja_sin_categoria: "Falta la categoría de una hoja. Vuelve a las columnas.",
  faltan_columnas: "Faltan columnas obligatorias. Vuelve a las columnas.",
  sin_encabezados: "No encontré los encabezados de una hoja. Vuelve a las columnas.",
  sin_filas: "No hay filas de datos para revisar. Vuelve a las columnas.",
};

const mensajeGenerico = "No se pudo revisar el archivo. Inténtalo de nuevo.";

const mensajesAlGuardar: Readonly<Record<string, string>> = {
  ya_aplicada: "Esta carga ya se aplicó. No se guardó nada de nuevo.",
  la_revision_cambio: "Algo cambió desde la revisión, por ejemplo un IMEI que se registró mientras tanto. No se guardó nada. Revisa de nuevo para ver qué filas entran ahora.",
  no_autorizado: "Solo el dueño puede cargar inventario.",
  sin_sesion: "Tu sesión terminó. Vuelve a entrar.",
};

const mensajeAlGuardar = "No se pudo guardar. No se guardó nada; inténtalo de nuevo.";

function textoDeConfirmacion(entran: number, noEntran: number): string {
  const guardan = entran === 1 ? "Se guardará 1 fila" : `Se guardarán ${entran} filas`;
  if (noEntran === 0) {
    return `${guardan}. ¿Guardar?`;
  }
  return `${guardan} y ${noEntran} ${noEntran === 1 ? "se quedará fuera" : "se quedarán fuera"}. ¿Guardar?`;
}

function Cifra({ valor, titulo, destacada = false }: { readonly valor: number; readonly titulo: string; readonly destacada?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-xl p-4 ${destacada ? "bg-primary/15" : "bg-muted"}`}>
      <span className="text-3xl font-bold">{valor}</span>
      <span className="text-sm font-medium">{titulo}</span>
    </div>
  );
}

export function RevisionDeCarga({
  archivo,
  datos,
  omitidas,
  confirmando,
  alRevisar,
  alVolver,
  alConfirmar,
  alGuardada,
  alFallarAlGuardar,
}: {
  readonly archivo: File;
  readonly datos: DatosDeLectura;
  readonly omitidas: ReadonlySet<string>;
  readonly confirmando: boolean;
  readonly alRevisar: (revision: RevisionDeLaCarga) => void;
  readonly alVolver: () => void;
  readonly alConfirmar: () => void;
  readonly alGuardada: (cargaId: string, resultado: ResultadoGuardado) => void;
  readonly alFallarAlGuardar: () => void;
}) {
  const [preguntando, setPreguntando] = useState(false);
  const [intento, setIntento] = useState(0);
  const [cambioLaRevision, setCambioLaRevision] = useState(false);
  const [revision, setRevision] = useState<DatosDeRevision | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<FiltroDeFilas>("todas");
  const [busqueda, setBusqueda] = useState("");
  const [filas, setFilas] = useState<readonly FilaRevisada[]>([]);
  const [total, setTotal] = useState(0);
  const [cargandoFilas, setCargandoFilas] = useState(false);
  const [errorDeFilas, setErrorDeFilas] = useState<string | null>(null);
  const [aceptando, setAceptando] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [avisoDeAccion, setAvisoDeAccion] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    async function revisar() {
      try {
        const formulario = new FormData();
        formulario.append("archivo", archivo);
        formulario.append("elecciones", eleccionesParaRevisar(datos, omitidas));
        const resultado = await previsualizarCarga(formulario);
        if (!vigente) {
          return;
        }
        if (!resultado.ok) {
          setErrorGeneral(mensajesDeError[resultado.detalle ?? resultado.error] ?? mensajeGenerico);
          return;
        }
        setRevision(resultado.datos);
        alRevisar({ cargaId: resultado.datos.cargaId, entran: resultado.datos.resumen.entran, porConfirmar: resultado.datos.resumen.porConfirmar });
      } catch {
        if (vigente) {
          setErrorGeneral(mensajeGenerico);
        }
      }
    }
    void revisar();
    return () => {
      vigente = false;
    };
  }, [archivo, datos, omitidas, alRevisar, intento]);

  const cargaId = revision?.cargaId ?? null;

  useEffect(() => {
    if (!confirmando) {
      return;
    }
    function avisar(evento: BeforeUnloadEvent) {
      evento.preventDefault();
    }
    window.addEventListener("beforeunload", avisar);
    return () => {
      window.removeEventListener("beforeunload", avisar);
    };
  }, [confirmando]);

  useEffect(() => {
    if (cargaId === null) {
      return;
    }
    let vigente = true;
    async function cargar() {
      setCargandoFilas(true);
      setErrorDeFilas(null);
      try {
        const resultado = await filasDeCarga({ cargaId: cargaId ?? "", filtro, busqueda, desde: 0, limite: porPagina });
        if (!vigente) {
          return;
        }
        if (!resultado.ok) {
          setErrorDeFilas("No se pudieron cargar las filas. Inténtalo de nuevo.");
          return;
        }
        setFilas(resultado.datos.filas);
        setTotal(resultado.datos.total);
      } catch {
        if (vigente) {
          setErrorDeFilas("No se pudieron cargar las filas. Inténtalo de nuevo.");
        }
      } finally {
        if (vigente) {
          setCargandoFilas(false);
        }
      }
    }
    void cargar();
    return () => {
      vigente = false;
    };
  }, [cargaId, filtro, busqueda, revision?.resumen]);

  async function verMas() {
    if (cargaId === null) {
      return;
    }
    setCargandoFilas(true);
    setErrorDeFilas(null);
    try {
      const resultado = await filasDeCarga({ cargaId, filtro, busqueda, desde: filas.length, limite: porPagina });
      if (!resultado.ok) {
        setErrorDeFilas("No se pudieron cargar más filas. Inténtalo de nuevo.");
        return;
      }
      setFilas((previas) => [...previas, ...resultado.datos.filas]);
      setTotal(resultado.datos.total);
    } catch {
      setErrorDeFilas("No se pudieron cargar más filas. Inténtalo de nuevo.");
    } finally {
      setCargandoFilas(false);
    }
  }

  async function aceptar(aceptaciones: readonly { readonly texto: string; readonly sucursal: string }[]) {
    if (cargaId === null || revision === null || aceptaciones.length === 0) {
      return;
    }
    setAceptando(true);
    setAvisoDeAccion(null);
    try {
      const resultado = await aceptarSucursalesDeCarga({ cargaId, aceptaciones: [...aceptaciones] });
      if (!resultado.ok) {
        setAvisoDeAccion("No se pudieron aceptar las sucursales. Inténtalo de nuevo.");
        return;
      }
      const nueva = { ...revision, resumen: resultado.datos.resumen, sucursalesPorConfirmar: resultado.datos.sucursalesPorConfirmar };
      setRevision(nueva);
      alRevisar({ cargaId, entran: nueva.resumen.entran, porConfirmar: nueva.resumen.porConfirmar });
    } catch {
      setAvisoDeAccion("No se pudieron aceptar las sucursales. Inténtalo de nuevo.");
    } finally {
      setAceptando(false);
    }
  }

  async function guardar() {
    if (cargaId === null) {
      return;
    }
    setPreguntando(false);
    setAvisoDeAccion(null);
    alConfirmar();
    try {
      const resultado = await confirmarCarga({ cargaId });
      if (resultado.ok) {
        alGuardada(cargaId, resultado.datos);
        return;
      }
      setCambioLaRevision((resultado.detalle ?? resultado.error) === "la_revision_cambio");
      setAvisoDeAccion(mensajesAlGuardar[resultado.detalle ?? resultado.error] ?? mensajeAlGuardar);
    } catch {
      setAvisoDeAccion(mensajeAlGuardar);
    }
    alFallarAlGuardar();
  }

  function revisarDeNuevo() {
    setCambioLaRevision(false);
    setAvisoDeAccion(null);
    setRevision(null);
    setIntento((previo) => previo + 1);
  }

  async function bajarErrores() {
    if (cargaId === null) {
      return;
    }
    setBajando(true);
    setAvisoDeAccion(null);
    try {
      const resultado = await descargarErroresDeCarga({ cargaId });
      if (resultado.ok) {
        descargarArchivo(resultado.datos);
      } else {
        setAvisoDeAccion("No se pudo descargar el archivo de errores. Inténtalo de nuevo.");
      }
    } catch {
      setAvisoDeAccion("No se pudo descargar el archivo de errores. Inténtalo de nuevo.");
    } finally {
      setBajando(false);
    }
  }

  if (errorGeneral !== null) {
    return (
      <Tarjeta>
        <p role="alert" className={`rounded-xl p-4 ${paleta.error}`}>
          {errorGeneral}
        </p>
        <Button variant="outline" className="mt-6 w-full lg:w-auto" onClick={alVolver}>
          Volver a las columnas
        </Button>
      </Tarjeta>
    );
  }
  if (revision === null) {
    return (
      <Tarjeta>
        <p role="status" className="flex items-center gap-2 font-medium">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Revisando {archivo.name}…
        </p>
      </Tarjeta>
    );
  }

  const resumen = revision.resumen;
  const nombresDeSucursal = new Map(revision.sucursales.map((sucursal) => [sucursal.codigo, sucursal.nombre]));
  const conteos: Readonly<Record<FiltroDeFilas, number>> = { todas: resumen.leidas, errores: resumen.conError, avisos: resumen.conAviso, listas: resumen.listas, por_confirmar: resumen.porConfirmar };

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start">
      <div className="flex flex-col gap-4 lg:sticky lg:top-6">
        <Tarjeta>
          <p className="font-semibold break-all">{revision.nombreArchivo}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {Object.keys(revision.hojas).length} {Object.keys(revision.hojas).length === 1 ? "hoja" : "hojas"} · {resumen.leidas} filas leídas
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Cifra valor={resumen.entran} titulo="Entran" destacada />
            <Cifra valor={resumen.noEntran} titulo="No entran" />
          </div>
          <ul aria-label="Desglose de las filas" className="mt-4 flex flex-col gap-1 text-sm text-muted-foreground">
            <li>{resumen.listas} listas para guardar</li>
            <li>{resumen.conAviso} con aviso (se guardan; conviene mirarlas)</li>
            <li>{resumen.conError} con error (no se guardan)</li>
            {resumen.porConfirmar > 0 ? <li>{resumen.porConfirmar} por confirmar (no entran hasta aceptarlas)</li> : null}
            <li>{resumen.ignoradas} ignoradas (totales y filas en blanco)</li>
          </ul>
          <p className="mt-3 text-sm font-medium">{resumen.productosNuevos === 1 ? "Se creará 1 producto nuevo" : `Se crearán ${resumen.productosNuevos} productos nuevos`}</p>
          {resumen.noEntran > 0 ? (
            <div className="mt-4 flex flex-col gap-2">
              <p className="text-sm">{resumen.noEntran === 1 ? "1 fila no se guardará. Descárgala para corregirla." : `${resumen.noEntran} filas no se guardarán. Descárgalas para corregirlas.`}</p>
              <Button variant="outline" className="w-full" disabled={bajando} onClick={() => void bajarErrores()}>
                Descargar errores
              </Button>
            </div>
          ) : null}
          {avisoDeAccion === null ? null : (
            <p role="alert" className={`mt-4 rounded-xl p-3 text-sm ${paleta.error}`}>
              {avisoDeAccion}
            </p>
          )}
        </Tarjeta>
        {revision.sucursalesPorConfirmar.length > 0 ? (
          <Tarjeta>
            <h2 className="text-base font-bold">Textos por confirmar</h2>
            <p className="mt-1 text-sm text-muted-foreground">El archivo escribe estas sucursales distinto. Acepta la sugerencia para que esas filas entren.</p>
            <ul aria-label="Sucursales por confirmar" className="mt-3 flex flex-col gap-3">
              {revision.sucursalesPorConfirmar.map((sugerida) => (
                <li key={sugerida.texto} className="flex flex-col gap-2 rounded-xl bg-muted p-3">
                  <p className="text-sm">
                    «<span className="font-medium wrap-break-word">{sugerida.texto}</span>» → <span className="font-medium">{nombresDeSucursal.get(sugerida.sucursal) ?? sugerida.sucursal}</span> · {sugerida.filas} {sugerida.filas === 1 ? "fila" : "filas"}
                  </p>
                  <Button
                    variant="outline"
                    disabled={aceptando}
                    onClick={() => void aceptar([{ texto: sugerida.texto, sucursal: sugerida.sucursal }])}
                  >
                    Aceptar «{nombresDeSucursal.get(sugerida.sucursal) ?? sugerida.sucursal}»
                  </Button>
                </li>
              ))}
            </ul>
            {revision.sucursalesPorConfirmar.length > 1 ? (
              <Button className="mt-3 w-full" disabled={aceptando} onClick={() => void aceptar(revision.sucursalesPorConfirmar.map((sugerida) => ({ texto: sugerida.texto, sucursal: sugerida.sucursal })))}>
                Aceptar todas
              </Button>
            ) : null}
          </Tarjeta>
        ) : null}
        {cambioLaRevision ? (
          <Tarjeta>
            <Button size="lg" className="w-full" onClick={revisarDeNuevo}>
              Revisar de nuevo
            </Button>
          </Tarjeta>
        ) : resumen.entran > 0 ? (
          <Tarjeta>
            {preguntando ? (
              <div role="alertdialog" aria-label="Confirmar el guardado" className="flex flex-col gap-3">
                <p className="font-medium">{textoDeConfirmacion(resumen.entran, resumen.noEntran)}</p>
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="outline" onClick={() => {
                      setPreguntando(false);
                    }}>
                    Cancelar
                  </Button>
                  <Button disabled={confirmando} onClick={() => void guardar()}>
                    Guardar
                  </Button>
                </div>
              </div>
            ) : (
              <Button size="lg" className="w-full" disabled={confirmando || aceptando} onClick={() => {
                  setPreguntando(true);
                }}>
                {confirmando ? "Guardando…" : resumen.entran === 1 ? "Guardar 1 fila" : `Guardar ${resumen.entran} filas`}
              </Button>
            )}
          </Tarjeta>
        ) : (
          <Tarjeta>
            <p className="text-sm">No hay filas que guardar: ninguna entra. Corrige el archivo con los errores descargados y súbelo de nuevo.</p>
          </Tarjeta>
        )}
        <Button variant="outline" className="w-full" disabled={confirmando} onClick={alVolver}>
          Volver a las columnas
        </Button>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <ResumenPorSucursal cargaId={revision.cargaId} version={revision.resumen} />
        <FilasDeCarga
          filas={filas}
          total={total}
          filtro={filtro}
          busqueda={busqueda}
          conteos={conteos}
          cargando={cargandoFilas}
          error={errorDeFilas}
          nombresDeSucursal={nombresDeSucursal}
          alFiltrar={setFiltro}
          alBuscar={setBusqueda}
          alVerMas={() => void verMas()}
        />
      </div>
    </div>
  );
}
