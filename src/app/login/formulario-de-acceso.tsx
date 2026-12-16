"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition, type SyntheticEvent } from "react";
import { iniciarSesion } from "@/servidor/acciones/sesion";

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
      <label className="flex flex-col gap-1 text-sm font-medium">
        Correo
        <input name="correo" type="email" autoComplete="username" required className="h-12 rounded-xl border border-slate-300 bg-white px-3 text-base" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Clave
        <input name="clave" type="password" autoComplete="current-password" required className="h-12 rounded-xl border border-slate-300 bg-white px-3 text-base" />
      </label>
      {mensaje === null ? null : (
        <p role="alert" className="text-sm text-red-700">
          {mensaje}
        </p>
      )}
      <button type="submit" disabled={enCurso} className="h-12 rounded-xl bg-slate-900 text-base font-semibold text-white disabled:opacity-60">
        {enCurso ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
