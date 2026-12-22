"use client";
import { Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sugerenciasPorSeccion, type SeccionConAsistente } from "@/config/sugerencias-del-agente";
import { textosDeLaPantallaDelAgente as textos } from "@/config/textos-del-agente";
import { estadoDelAsistente } from "@/servidor/acciones/agente";
import { ChatDelAgente } from "../../agente/chat-del-agente";

export function AsistenteDelPanel({ seccion }: { readonly seccion: SeccionConAsistente }) {
  const [abierto, setAbierto] = useState(false);
  const [conectado, setConectado] = useState<boolean | null>(null);
  const botonAbrir = useRef<HTMLButtonElement>(null);
  const botonCerrar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    let vigente = true;
    void estadoDelAsistente({}).then((resultado) => {
      if (vigente) setConectado(resultado.ok && resultado.datos.conectado);
    });
    botonCerrar.current?.focus();
    function alTeclear(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        setAbierto(false);
        botonAbrir.current?.focus();
      }
    }
    document.addEventListener("keydown", alTeclear);
    return () => {
      vigente = false;
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  return (
    <>
      <button
        ref={botonAbrir}
        type="button"
        onClick={() => { setAbierto(true); }}
        aria-haspopup="dialog"
        className="fixed right-4 bottom-20 z-30 flex h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-lg transition-[filter] hover:brightness-95 lg:right-8 lg:bottom-8"
      >
        <Sparkles aria-hidden="true" className="size-5" />
        {textos.abrirAsistente}
      </button>
      {
        <div className={`${abierto ? "flex" : "hidden"} fixed inset-0 z-40 items-end justify-end bg-black/30 lg:items-stretch`} onClick={() => { setAbierto(false); }}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={textos.chatTitulo}
            onClick={(evento) => { evento.stopPropagation(); }}
            className="flex h-[85dvh] w-full flex-col gap-4 rounded-t-2xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl lg:h-auto lg:w-104 lg:rounded-none lg:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold tracking-tight">{textos.chatTitulo}</h2>
              <button
                ref={botonCerrar}
                type="button"
                aria-label={textos.cerrarAsistente}
                onClick={() => {
                  setAbierto(false);
                  botonAbrir.current?.focus();
                }}
                className="flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted"
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            <ChatDelAgente conectado={conectado === true} sugerencias={sugerenciasPorSeccion[seccion]} enPanel />
          </div>
        </div>
      }
    </>
  );
}
