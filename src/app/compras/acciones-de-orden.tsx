"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { textoDeRechazoDeComprasDesconocido, textosDeLaPantallaDeCompras as textos, textosDeRechazoDeCompras } from "@/config/textos-de-compras";
import { cancelarOrden, recibirOrden } from "@/servidor/acciones/compras";
import { Button } from "../_componentes/ui/button";

interface Props {
  readonly ordenId: string;
  readonly producto: string;
  readonly cantidad: number;
  readonly porUnidad: boolean;
  readonly etiquetaIdentificador: string | null;
}

type Accion = "recibir" | "cancelar";

export function AccionesDeOrden({ ordenId, producto, cantidad, porUnidad, etiquetaIdentificador }: Props) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [identificadores, setIdentificadores] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciar] = useTransition();

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo === null) return;
    if (accion !== null && !dialogo.open) dialogo.showModal();
    if (accion === null && dialogo.open) dialogo.close();
  }, [accion]);

  function abrir(siguiente: Accion) {
    setError(null);
    setAccion(siguiente);
  }

  function confirmar() {
    if (accion === null) return;
    const lista = identificadores
      .split("\n")
      .map((linea) => linea.trim())
      .filter((linea) => linea !== "");
    iniciar(async () => {
      const resultado =
        accion === "cancelar"
          ? await cancelarOrden({ ordenId })
          : await recibirOrden({ ordenId, ...(porUnidad ? { identificadores: lista } : {}) });
      if (resultado.ok) {
        setAccion(null);
        setError(null);
        router.refresh();
        return;
      }
      setError(textosDeRechazoDeCompras[resultado.detalle ?? ""] ?? textoDeRechazoDeComprasDesconocido);
    });
  }

  const recibiendo = accion === "recibir";
  return (
    <div className="mt-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button disabled={enCurso} onClick={() => { abrir("recibir"); }}>
          {textos.recibir}
        </Button>
        <Button variant="outline" disabled={enCurso} onClick={() => { abrir("cancelar"); }}>
          {textos.cancelar}
        </Button>
      </div>
      <dialog
        ref={hoja}
        aria-labelledby={`titulo-${ordenId}`}
        onClose={() => { setAccion(null); }}
        className="m-0 mt-auto w-full max-w-none rounded-t-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/40 md:m-auto md:max-w-md md:rounded-xl md:p-6"
      >
        {accion === null ? null : (
          <div className="grid gap-4">
            <h2 id={`titulo-${ordenId}`} className="text-xl font-semibold">
              {recibiendo ? textos.confirmarRecibir : textos.confirmarCancelar}
            </h2>
            <p className="text-sm text-muted-foreground">
              {cantidad} × {producto}. {recibiendo ? textos.consecuenciaRecibir : textos.consecuenciaCancelar}
            </p>
            {recibiendo && porUnidad ? (
              <label className="grid gap-1.5 text-sm font-medium">
                {textos.identificadoresTitulo(etiquetaIdentificador ?? "Identificador", cantidad)}
                <textarea
                  value={identificadores}
                  onChange={(evento) => { setIdentificadores(evento.target.value); }}
                  rows={Math.min(Math.max(cantidad, 3), 8)}
                  inputMode="numeric"
                  autoCapitalize="off"
                  spellCheck={false}
                  aria-describedby={`ayuda-${ordenId}`}
                  className="w-full rounded-xl border border-border bg-white p-3 text-base tabular-nums"
                />
                <span id={`ayuda-${ordenId}`} className="text-xs font-normal text-muted-foreground">
                  {textos.identificadoresAyuda}
                </span>
              </label>
            ) : null}
            {error === null ? null : (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
              <Button type="button" variant="outline" disabled={enCurso} onClick={() => { setAccion(null); }}>
                {textos.volver}
              </Button>
              <Button type="button" disabled={enCurso} onClick={confirmar}>
                {enCurso ? textos.guardando : recibiendo ? textos.confirmarRecibirBoton : textos.confirmarCancelarBoton}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
