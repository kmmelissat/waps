"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { textoDeRevision, textosDeLaPantallaDelAgente as textos, textosDeRechazoDeLaRevision } from "@/config/textos-del-agente";
import { revisarAhora } from "@/servidor/acciones/agente";
import { Button } from "../_componentes/ui/button";

export function RevisarAhora() {
  const router = useRouter();
  const [enCurso, iniciar] = useTransition();
  const [aviso, setAviso] = useState<{ readonly texto: string; readonly error: boolean } | null>(null);

  function revisar() {
    setAviso(null);
    iniciar(async () => {
      const resultado = await revisarAhora({});
      setAviso(
        resultado.ok
          ? { texto: textoDeRevision(resultado.datos), error: false }
          : { texto: textosDeRechazoDeLaRevision[resultado.detalle ?? ""] ?? textos.revisionFallo, error: true },
      );
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      <Button variant="outline" disabled={enCurso} onClick={revisar}>
        {enCurso ? textos.revisando : textos.revisarAhora}
      </Button>
      <p role={aviso?.error === true ? "alert" : "status"} className={`text-sm ${aviso?.error === true ? "font-medium text-destructive" : "text-muted-foreground"}`}>
        {aviso?.texto}
      </p>
    </div>
  );
}
