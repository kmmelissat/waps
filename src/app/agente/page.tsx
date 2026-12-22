import { redirect } from "next/navigation";
import { sugerenciasPorSeccion } from "@/config/sugerencias-del-agente";
import { textosDeLaPantallaDelAgente as textos } from "@/config/textos-del-agente";
import { listarPropuestas } from "@/servidor/acciones/agente";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { Tarjeta, TituloDePagina } from "../_componentes/panel/piezas";
import { ChatDelAgente } from "./chat-del-agente";
import { RevisarAhora } from "./revisar-ahora";
import { TarjetaDePropuesta } from "./tarjeta-de-propuesta";

export const dynamic = "force-dynamic";

export default async function PaginaDelAgente() {
  const lista = await listarPropuestas({});
  if (!lista.ok && lista.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="agente">
      <TituloDePagina titulo={textos.titulo} texto={textos.explicacion}>
        {lista.ok ? <RevisarAhora /> : null}
      </TituloDePagina>
      {!lista.ok ? (
        <p role="alert" className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">
          {lista.error === "no_autorizado" ? textos.sinAcceso : textos.fallo}
        </p>
      ) : (
        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div>
          <section aria-labelledby="titulo-abiertas">
            <h2 id="titulo-abiertas" className="text-xl font-bold tracking-tight">
              {textos.abiertas} <span className="text-muted-foreground tabular-nums">({lista.datos.abiertas.length})</span>
            </h2>
            {lista.datos.abiertas.length === 0 ? (
              <p className="mt-4 rounded-xl bg-white p-4 text-muted-foreground">{textos.vacioAbiertas}</p>
            ) : (
              <ul aria-label={textos.abiertas} className="mt-4 grid items-start gap-3 2xl:grid-cols-2">
                {lista.datos.abiertas.map((propuesta) => (
                  <li key={propuesta.id}>
                    <TarjetaDePropuesta propuesta={propuesta} abierta />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="titulo-recientes" className="mt-10">
            <h2 id="titulo-recientes" className="text-xl font-bold tracking-tight">
              {textos.recientes}
            </h2>
            {lista.datos.recientes.length === 0 ? (
              <Tarjeta className="mt-4">
                <p className="text-muted-foreground">{textos.vacioRecientes}</p>
              </Tarjeta>
            ) : (
              <ul aria-label={textos.recientes} className="mt-4 grid items-start gap-3 2xl:grid-cols-2">
                {lista.datos.recientes.map((propuesta) => (
                  <li key={propuesta.id}>
                    <TarjetaDePropuesta propuesta={propuesta} abierta={false} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          </div>
          <div className="lg:sticky lg:top-6">
            <ChatDelAgente conectado={lista.datos.asistenteConectado} sugerencias={sugerenciasPorSeccion.agente} />
          </div>
        </div>
      )}
    </PanelShell>
  );
}
