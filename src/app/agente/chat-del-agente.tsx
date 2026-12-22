"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { textoDeRechazoDelChatDesconocido, textosDeLaPantallaDelAgente as textos, textosDeRechazoDelChat } from "@/config/textos-del-agente";
import { preguntarAlAgente } from "@/servidor/acciones/agente";
import { Button } from "../_componentes/ui/button";
import { Tarjeta } from "../_componentes/panel/piezas";

interface Turno {
  readonly rol: "usuario" | "agente";
  readonly texto: string;
  readonly error?: boolean;
}

const largoMaximo = 2000;

interface PropiedadesDelChat {
  readonly conectado: boolean;
  readonly sugerencias: readonly string[];
  readonly enPanel?: boolean;
}

export function ChatDelAgente({ conectado, sugerencias, enPanel = false }: PropiedadesDelChat) {
  const [turnos, setTurnos] = useState<readonly Turno[]>([]);
  const [pregunta, setPregunta] = useState("");
  const [enCurso, iniciar] = useTransition();
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fin.current?.scrollIntoView({ block: "nearest" });
  }, [turnos, enCurso]);

  function enviar(evento: React.SyntheticEvent) {
    evento.preventDefault();
    preguntar(pregunta);
  }

  function preguntar(contenido: string) {
    const texto = contenido.trim();
    if (texto === "" || enCurso || !conectado) return;
    const historial = turnos.filter((turno) => turno.error !== true).map(({ rol, texto: contenido }) => ({ rol, texto: contenido }));
    setTurnos([...turnos, { rol: "usuario", texto }]);
    setPregunta("");
    iniciar(async () => {
      const resultado = await preguntarAlAgente({ pregunta: texto, historial });
      setTurnos((actuales) => [
        ...actuales,
        resultado.ok
          ? { rol: "agente", texto: resultado.datos.texto }
          : { rol: "agente", texto: textosDeRechazoDelChat[resultado.detalle ?? ""] ?? textoDeRechazoDelChatDesconocido, error: true },
      ]);
    });
  }

  const cuerpo = (
    <>
        <p className="text-sm text-muted-foreground">{textos.chatAyuda}</p>
        {conectado ? null : (
          <p role="status" className="rounded-xl bg-muted p-3 text-sm font-medium">
            {textos.asistenteDesconectado}
          </p>
        )}
        <div className={`flex min-h-40 flex-col gap-3 overflow-y-auto ${enPanel ? "flex-1" : "max-h-[28rem]"}`} aria-live="polite">
          {turnos.length === 0 ? (
            <div className="grid gap-2">
              <p className="text-sm text-muted-foreground">{textos.chatVacio}</p>
              <ul className="grid gap-2">
                {sugerencias.map((sugerencia) => (
                  <li key={sugerencia}>
                    <button
                      type="button"
                      disabled={!conectado || enCurso}
                      onClick={() => { preguntar(sugerencia); }}
                      className="min-h-11 w-full rounded-xl border border-border bg-background px-4 py-2 text-left text-sm transition-colors hover:bg-muted disabled:opacity-50"
                    >
                      {sugerencia}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {turnos.map((turno, indice) => (
            <div
              key={indice}
              className={`max-w-[90%] whitespace-pre-wrap break-words rounded-xl px-4 py-2 text-sm ${
                turno.rol === "usuario" ? "self-end bg-primary text-primary-foreground" : turno.error === true ? "self-start bg-destructive/10 text-destructive" : "self-start bg-muted"
              }`}
            >
              <span className="sr-only">{turno.rol === "usuario" ? textos.chatTuYo : textos.chatAgente}: </span>
              {turno.texto}
            </div>
          ))}
          {enCurso ? <p className="self-start text-sm text-muted-foreground">{textos.chatPensando}</p> : null}
          <div ref={fin} />
        </div>
        <form onSubmit={enviar} className="grid gap-2">
          <label htmlFor="pregunta-al-agente" className="text-sm font-medium">
            {textos.chatEtiqueta}
          </label>
          <textarea
            id="pregunta-al-agente"
            value={pregunta}
            maxLength={largoMaximo}
            rows={3}
            disabled={!conectado}
            onChange={(evento) => { setPregunta(evento.target.value); }}
            onKeyDown={(evento) => {
              if (evento.key === "Enter" && !evento.shiftKey) enviar(evento);
            }}
            className="w-full resize-none rounded-xl border border-border bg-background p-3 text-base"
          />
          <Button type="submit" disabled={enCurso || !conectado || pregunta.trim() === ""} className="w-full md:w-auto md:justify-self-end">
            {textos.chatEnviar}
          </Button>
        </form>
    </>
  );

  if (enPanel) {
    return <div className="flex min-h-0 flex-1 flex-col gap-4">{cuerpo}</div>;
  }
  return (
    <section aria-labelledby="titulo-chat">
      <h2 id="titulo-chat" className="text-xl font-bold tracking-tight">
        {textos.chatTitulo}
      </h2>
      <Tarjeta className="mt-4 flex flex-col gap-4">{cuerpo}</Tarjeta>
    </section>
  );
}
