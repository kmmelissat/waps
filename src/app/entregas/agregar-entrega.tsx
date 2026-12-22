"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { largoMaximoDeDireccion, largoMaximoDeReferencia, largoMinimoDeDireccion, textosDeLaPantallaDeEntregas as textos, textosDeRechazoDeEntrega } from "@/config/entregas";
import { agregarEntrega } from "@/servidor/acciones/entregas";
import { Button } from "../_componentes/ui/button";

const claseDeCampo = "w-full min-w-0 rounded-xl border border-border bg-background px-4 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function AgregarEntrega({ pedidos }: { readonly pedidos: readonly { readonly id: string; readonly texto: string }[] }) {
  const router = useRouter();
  const [pedidoId, setPedidoId] = useState("");
  const [direccion, setDireccion] = useState("");
  const [referencia, setReferencia] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  function guardar() {
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await agregarEntrega({ pedidoId, direccion, referencia });
      if (resultado.ok) {
        setPedidoId("");
        setDireccion("");
        setReferencia("");
      } else {
        setError(resultado.error === "entrada_invalida" ? (resultado.detalle ?? textos.fallido) : (textosDeRechazoDeEntrega[resultado.detalle ?? ""] ?? textos.fallido));
      }
      router.refresh();
    });
  }

  return (
    <details className="mt-6 rounded-xl border border-border bg-card px-4 md:px-5">
      <summary className="flex min-h-12 cursor-pointer items-center font-semibold">{textos.agregar}</summary>
      <form
        aria-label={textos.agregar}
        className="grid gap-3 pb-4 lg:grid-cols-[1fr_1.4fr_1fr_auto] lg:items-end"
        onSubmit={(evento) => {
          evento.preventDefault();
          guardar();
        }}
      >
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          {textos.pedido}
          <select value={pedidoId} onChange={(evento) => { setPedidoId(evento.target.value); }} required className={`h-12 ${claseDeCampo}`}>
            <option value="">Elige un pedido</option>
            {pedidos.map((pedido) => (
              <option key={pedido.id} value={pedido.id}>
                {pedido.texto}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          {textos.direccion}
          <input value={direccion} onChange={(evento) => { setDireccion(evento.target.value); }} required minLength={largoMinimoDeDireccion} maxLength={largoMaximoDeDireccion} className={`h-12 ${claseDeCampo}`} />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          {textos.referencia}
          <input value={referencia} onChange={(evento) => { setReferencia(evento.target.value); }} maxLength={largoMaximoDeReferencia} className={`h-12 ${claseDeCampo}`} />
        </label>
        <Button type="submit" size="lg" disabled={enCurso}>
          {enCurso ? textos.guardando : textos.guardarEntrega}
        </Button>
        {error === null ? null : (
          <p role="alert" className="text-sm font-medium text-destructive lg:col-span-4">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
