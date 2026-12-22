"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { textoDeRechazoDeLaTiendaDesconocido, textosDeRechazoDeLaTienda } from "@/config/tienda";
import { cancelarPedidoDeLaTienda, pagarPedidoDeLaTienda } from "@/servidor/acciones/compra";
import { paleta } from "../../../_componentes/paleta";
import { Button } from "../../../_componentes/ui/button";

export function PanelDePagoDePrueba({ codigo, token }: { readonly codigo: string; readonly token: string }) {
  const router = useRouter();
  const [enCurso, iniciar] = useTransition();
  const [confirmandoCancelar, setConfirmandoCancelar] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function ejecutar(accion: typeof pagarPedidoDeLaTienda) {
    setError(null);
    iniciar(async () => {
      const respuesta = await accion({ codigo, token });
      if (!respuesta.ok) {
        setError(respuesta.error === "rechazado" ? (textosDeRechazoDeLaTienda[respuesta.detalle ?? ""] ?? textoDeRechazoDeLaTiendaDesconocido) : textoDeRechazoDeLaTiendaDesconocido);
      }
      setConfirmandoCancelar(false);
      router.refresh();
    });
  }

  return (
    <section aria-label="Pago de prueba" className="grid gap-4 rounded-[24px] bg-(--tienda-lienzo) p-5">
      <p className={`rounded-xl px-4 py-3 text-sm font-medium ${paleta.aviso}`}>Demo: no se cobra nada. Este botón solo marca tu pedido como pagado.</p>
      <Button size="lg" disabled={enCurso} onClick={() => { ejecutar(pagarPedidoDeLaTienda); }}>
        {enCurso && !confirmandoCancelar ? "Confirmando…" : "Confirmar pago de prueba"}
      </Button>
      {confirmandoCancelar ? (
        <div className="grid gap-3 rounded-2xl bg-white p-4">
          <p className="text-sm font-medium">¿Cancelar tu pedido? Liberamos lo que reservaste.</p>
          <div className="flex flex-col gap-3 md:flex-row">
            <Button variant="destructive" size="lg" disabled={enCurso} onClick={() => { ejecutar(cancelarPedidoDeLaTienda); }}>
              Sí, cancelar pedido
            </Button>
            <Button variant="outline" size="lg" disabled={enCurso} onClick={() => { setConfirmandoCancelar(false); }}>
              No, volver
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" size="lg" disabled={enCurso} onClick={() => { setConfirmandoCancelar(true); }}>
          Cancelar pedido
        </Button>
      )}
      {error === null ? null : (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
