"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition, type SyntheticEvent } from "react";
import { iniciarSesion } from "@/servidor/acciones/sesion";
import { Button } from "../_componentes/ui/button";

export function FormularioDeAcceso() {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  function enviar(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    iniciarTransicion(async () => {
      const resultado = await iniciarSesion(datos);
      if (resultado.ok) {
        router.push("/");
        router.refresh();
      } else {
        setMensaje(resultado.detalle ?? "No se pudo iniciar sesión");
      }
    });
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4" aria-label="Iniciar sesión">
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Correo
        <input name="correo" type="email" autoComplete="username" required className="h-12 rounded-2xl border border-border bg-muted px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:bg-background" />
      </label>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Clave
        <input name="clave" type="password" autoComplete="current-password" required className="h-12 rounded-2xl border border-border bg-muted px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:bg-background" />
      </label>
      {mensaje === null ? null : (
        <p role="alert" className="text-sm font-medium text-destructive">
          {mensaje}
        </p>
      )}
      <Button type="submit" size="lg" disabled={enCurso}>
        {enCurso ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
