"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { textoDeRechazoDePropuestaDesconocido, textosDeLaPantallaDelAgente as textos, textosDeRechazoDePropuesta } from "@/config/textos-del-agente";
import { aprobarPropuesta, rechazarPropuesta } from "@/servidor/acciones/agente";
import { Button } from "../_componentes/ui/button";

interface Props {
  readonly propuestaId: string;
  readonly esAviso: boolean;
  readonly consecuencia: string | null;
}

export function DecidirPropuesta({ propuestaId, esAviso, consecuencia }: Props) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciar] = useTransition();

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo === null) return;
    if (confirmando && !dialogo.open) dialogo.showModal();
    if (!confirmando && dialogo.open) dialogo.close();
  }, [confirmando]);

  function decidir(aprobar: boolean) {
    iniciar(async () => {
      const resultado = aprobar ? await aprobarPropuesta({ propuestaId }) : await rechazarPropuesta({ propuestaId });
      if (resultado.ok) {
        setConfirmando(false);
        setError(null);
      } else {
        setError(textosDeRechazoDePropuesta[resultado.detalle ?? ""] ?? textoDeRechazoDePropuestaDesconocido);
      }
      router.refresh();
    });
  }

  return (
    <div className="mt-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        {esAviso ? (
          <Button variant="outline" disabled={enCurso} onClick={() => { decidir(false); }}>
            {enCurso ? textos.guardando : textos.descartar}
          </Button>
        ) : (
          <>
            <Button disabled={enCurso} onClick={() => { setError(null); setConfirmando(true); }}>
              {textos.aprobar}
            </Button>
            <Button variant="outline" disabled={enCurso} onClick={() => { decidir(false); }}>
              {enCurso && !confirmando ? textos.guardando : textos.rechazar}
            </Button>
          </>
        )}
      </div>
      {error !== null && !confirmando ? (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      <dialog
        ref={hoja}
        aria-labelledby={`titulo-${propuestaId}`}
        onClose={() => { setConfirmando(false); }}
        className="m-0 mt-auto w-full max-w-none rounded-t-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/40 md:m-auto md:max-w-md md:rounded-xl md:p-6"
      >
        {confirmando ? (
          <div className="grid gap-4">
            <h2 id={`titulo-${propuestaId}`} className="text-xl font-semibold">
              {textos.confirmarTitulo}
            </h2>
            {consecuencia === null ? null : <p className="text-sm text-muted-foreground">{consecuencia}</p>}
            {error === null ? null : (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
              <Button type="button" variant="outline" disabled={enCurso} onClick={() => { setConfirmando(false); }}>
                {textos.volver}
              </Button>
              <Button type="button" disabled={enCurso} onClick={() => { decidir(true); }}>
                {enCurso ? textos.guardando : textos.aprobar}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
