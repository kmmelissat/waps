"use client";
import { useRef, useState, useTransition, type SyntheticEvent } from "react";
import { largoMinimoDeClave, textosDeCuenta as textos } from "@/config/textos-de-cuenta";
import { cambiarMiClave } from "@/servidor/acciones/usuarios";
import { Button } from "../_componentes/ui/button";

const campo = "h-12 rounded-xl border border-border bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function FormularioDeClave() {
  const formulario = useRef<HTMLFormElement>(null);
  const [aviso, setAviso] = useState<{ readonly texto: string; readonly error: boolean } | null>(null);
  const [enCurso, iniciar] = useTransition();

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    if (datos.get("claveNueva") !== datos.get("claveRepetida")) {
      setAviso({ texto: textos.claveNoCoincide, error: true });
      return;
    }
    setAviso(null);
    iniciar(async () => {
      const resultado = await cambiarMiClave({ claveActual: datos.get("claveActual"), claveNueva: datos.get("claveNueva") });
      if (resultado.ok) {
        formulario.current?.reset();
        setAviso({ texto: textos.claveListo, error: false });
      } else {
        setAviso({ texto: textos.motivos[resultado.detalle ?? ""] ?? textos.fallo, error: true });
      }
    });
  }

  return (
    <form ref={formulario} onSubmit={enviar} aria-label={textos.claveTitulo} className="flex max-w-md flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {textos.claveActual}
        <input name="claveActual" type="password" autoComplete="current-password" required className={campo} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {textos.claveNueva}
        <input name="claveNueva" type="password" autoComplete="new-password" required minLength={largoMinimoDeClave} maxLength={72} className={campo} />
        <span className="text-xs font-normal text-muted-foreground">{textos.claveAyuda}</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {textos.claveRepetida}
        <input name="claveRepetida" type="password" autoComplete="new-password" required className={campo} />
      </label>
      <p role={aviso?.error === true ? "alert" : "status"} className={`min-h-5 text-sm ${aviso?.error === true ? "font-medium text-destructive" : "text-muted-foreground"}`}>
        {aviso?.texto}
      </p>
      <Button type="submit" size="lg" disabled={enCurso} className="self-start">
        {enCurso ? textos.claveGuardando : textos.claveGuardar}
      </Button>
    </form>
  );
}
