"use client";
import { Check, Share } from "lucide-react";
import { useState } from "react";
import { textosDeLaFicha as textos } from "@/config/tienda";
import { Button } from "../ui/button";

export function BotonCompartir({ titulo }: { readonly titulo: string }) {
  const [estado, setEstado] = useState<"reposo" | "copiado" | "fallo">("reposo");

  const compartir = async () => {
    const enlace = window.location.href;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: titulo, url: enlace });
        return;
      }
      await navigator.clipboard.writeText(enlace);
      setEstado("copiado");
      window.setTimeout(() => {
        setEstado("reposo");
      }, 2400);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setEstado("fallo");
    }
  };

  return (
    <div className="grid gap-1">
      <Button
        type="button"
        size="lg"
        variant="outline"
        className="w-full gap-2 bg-white transition-transform duration-200 active:scale-[0.98]"
        onClick={() => {
          void compartir();
        }}
      >
        {estado === "copiado" ? <Check aria-hidden="true" className="size-4" /> : <Share aria-hidden="true" className="size-4" />}
        {estado === "copiado" ? textos.enlaceCopiado : textos.compartir}
      </Button>
      <p role="status" className="min-h-4 text-center text-[12px] text-muted-foreground">
        {estado === "fallo" ? textos.noSePudoCompartir : ""}
      </p>
    </div>
  );
}
