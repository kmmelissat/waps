"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { avisoDeCancelarConPago } from "@/config/estados";
import { textoDeRechazoDesconocido, textosDeRechazo } from "@/config/rechazos";
import { cambiarEstadoDelPedido } from "@/servidor/acciones/pedidos";
import { paleta } from "../../_componentes/paleta";
import { Button } from "../../_componentes/ui/button";

interface Accion {
  readonly a: string;
  readonly motivo: "sin" | "opcional" | "obligatorio";
  readonly boton: string;
  readonly confirmacion: string | null;
}

interface Props {
  readonly pedidoId: string;
  readonly acciones: readonly Accion[];
  readonly nota: string | null;
}

export function AccionesDelPedido({ pedidoId, acciones, nota }: Props) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [elegida, setElegida] = useState<Accion | null>(null);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo === null) return;
    if (elegida !== null && !dialogo.open) dialogo.showModal();
    if (elegida === null && dialogo.open) dialogo.close();
  }, [elegida]);

  function cerrar() {
    setElegida(null);
    setMotivo("");
    setError(null);
  }

  function ejecutar(accion: Accion) {
    iniciarTransicion(async () => {
      const texto = motivo.trim();
      const resultado = await cambiarEstadoDelPedido({ pedidoId, a: accion.a, ...(texto === "" ? {} : { motivo: texto }) });
      if (resultado.ok) {
        cerrar();
      } else {
        setError(textosDeRechazo[resultado.detalle ?? ""] ?? textoDeRechazoDesconocido);
      }
      router.refresh();
    });
  }

  function elegir(accion: Accion) {
    setError(null);
    if (accion.confirmacion === null && accion.motivo === "sin") {
      ejecutar(accion);
    } else {
      setElegida(accion);
    }
  }

  if (acciones.length === 0 && nota === null) {
    return null;
  }

  const avance = acciones.filter((accion) => accion.a !== "cancelado");
  const cancelar = acciones.find((accion) => accion.a === "cancelado");
  const falta = elegida?.motivo === "obligatorio" && motivo.trim() === "";

  return (
    <section aria-label="Acciones del pedido" className="mt-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {avance.map((accion) => (
          <Button key={accion.a} size="lg" disabled={enCurso} onClick={() => { elegir(accion); }}>
            {enCurso && elegida === null ? "Guardando…" : accion.boton}
          </Button>
        ))}
        {cancelar === undefined ? null : (
          <Button size="lg" variant="destructive" disabled={enCurso} onClick={() => { elegir(cancelar); }}>
            {cancelar.boton}
          </Button>
        )}
      </div>
      {nota === null ? null : <p className="mt-3 text-sm text-muted-foreground">{nota}</p>}
      {error !== null && elegida === null ? (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <dialog
        ref={hoja}
        aria-labelledby="titulo-de-la-hoja"
        onClose={cerrar}
        className="m-0 mt-auto w-full max-w-none rounded-t-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/40 md:m-auto md:max-w-md md:rounded-xl md:p-6"
      >
        {elegida === null ? null : (
          <form
            onSubmit={(evento) => {
              evento.preventDefault();
              ejecutar(elegida);
            }}
            className="grid gap-4"
          >
            <h2 id="titulo-de-la-hoja" className="text-xl font-semibold">
              {elegida.boton}
            </h2>
            {elegida.confirmacion === null ? null : <p className="text-sm text-muted-foreground">{elegida.confirmacion}</p>}
            {elegida.motivo === "sin" ? null : (
              <label className="grid gap-1.5 text-sm font-semibold">
                {elegida.motivo === "obligatorio" ? "Motivo" : "Motivo (opcional)"}
                <textarea
                  value={motivo}
                  onChange={(evento) => { setMotivo(evento.target.value); }}
                  maxLength={300}
                  rows={3}
                  required={elegida.motivo === "obligatorio"}
                  className="rounded-xl border border-border bg-background px-4 py-3 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </label>
            )}
            {elegida.motivo === "obligatorio" ? <p className={`rounded-xl px-4 py-3 text-sm font-medium ${paleta.aviso}`}>{avisoDeCancelarConPago}</p> : null}
            {error === null ? null : (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
              <Button type="button" size="lg" variant="outline" onClick={cerrar} disabled={enCurso}>
                Volver
              </Button>
              <Button type="submit" size="lg" variant={elegida.a === "cancelado" ? "destructive" : "default"} disabled={enCurso || falta}>
                {enCurso ? "Guardando…" : elegida.boton}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </section>
  );
}
