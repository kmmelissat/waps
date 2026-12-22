"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { textoDeRechazoDeLaTiendaDesconocido, textosDeRechazoDeLaTienda } from "@/config/tienda";
import { buscarPedidoDeLaTienda } from "@/servidor/acciones/compra";
import { Button, buttonVariants } from "../../ui/button";
import { guardarUltimoPedido, leerUltimoPedido, useTextoDelUltimoPedido } from "./ultimo-pedido";

const estiloDeCampo =
  "h-12 w-full rounded-xl border border-transparent bg-(--tienda-lienzo) px-4 text-base font-normal outline-none transition-[background-color,box-shadow] duration-200 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-(--tienda-marca) aria-invalid:border-destructive";

function direccionDelPedido(codigo: string, token: string): string {
  return `/tienda/pedido/${encodeURIComponent(codigo)}?t=${encodeURIComponent(token)}`;
}

export function BuscarPedido() {
  const router = useRouter();
  const ultimo = leerUltimoPedido(useTextoDelUltimoPedido());
  const [codigo, setCodigo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [enCurso, setEnCurso] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buscar(evento: React.SyntheticEvent) {
    evento.preventDefault();
    if (codigo.trim() === "" || telefono.trim() === "") {
      setError("Escribe tu código y tu teléfono");
      return;
    }
    setError(null);
    setEnCurso(true);
    try {
      const respuesta = await buscarPedidoDeLaTienda({ codigo, telefono });
      if (respuesta.ok) {
        guardarUltimoPedido(respuesta.datos);
        router.push(direccionDelPedido(respuesta.datos.codigo, respuesta.datos.token));
        return;
      }
      setError(respuesta.error === "rechazado" ? (textosDeRechazoDeLaTienda[respuesta.detalle ?? ""] ?? textoDeRechazoDeLaTiendaDesconocido) : textoDeRechazoDeLaTiendaDesconocido);
    } catch {
      setError(textoDeRechazoDeLaTiendaDesconocido);
    } finally {
      setEnCurso(false);
    }
  }

  return (
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-16">
      <form onSubmit={(evento) => void buscar(evento)} noValidate aria-label="Buscar mi pedido" className="grid content-start gap-4">
        <label className="grid gap-1.5 text-sm font-semibold">
          Código del pedido
          <input value={codigo} onChange={(e) => { setCodigo(e.target.value); }} placeholder="P-AB3K9Z" autoCapitalize="characters" autoComplete="off" maxLength={20} className={estiloDeCampo} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">
          Teléfono con el que compraste
          <input value={telefono} onChange={(e) => { setTelefono(e.target.value); }} autoComplete="tel" inputMode="tel" maxLength={30} className={estiloDeCampo} />
        </label>
        {error === null ? null : (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={enCurso} className="w-full lg:w-fit">
          {enCurso ? "Buscando…" : "Ver mi pedido"}
        </Button>
      </form>
      {ultimo === null ? null : (
        <aside aria-label="Tu último pedido" className="content-start rounded-[24px] bg-(--tienda-lienzo) p-5">
          <h2 className="text-lg font-semibold">Tu último pedido en este dispositivo</h2>
          <p className="mt-1 text-sm text-muted-foreground">Pedido {ultimo.codigo}</p>
          <Link href={direccionDelPedido(ultimo.codigo, ultimo.token)} className={`${buttonVariants({ size: "lg" })} mt-4 w-full lg:w-fit`}>
            Abrir {ultimo.codigo}
          </Link>
        </aside>
      )}
    </div>
  );
}
