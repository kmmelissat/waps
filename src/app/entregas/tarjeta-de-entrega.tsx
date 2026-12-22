"use client";
import { MapPin, Phone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { largoMaximoDeDireccion, largoMaximoDeMotivo, largoMaximoDeReferencia, largoMinimoDeDireccion, textosDeLaPantallaDeEntregas as textos, textosDeRechazoDeEntrega } from "@/config/entregas";
import { asignarRepartidorDeEntrega, cambiarDireccionDeEntrega, cambiarEstadoDeLaEntrega } from "@/servidor/acciones/entregas";
import { paleta } from "../_componentes/paleta";
import { Button } from "../_componentes/ui/button";

interface Accion {
  readonly a: string;
  readonly motivo: "sin" | "obligatorio";
  readonly boton: string;
  readonly confirmacion: string | null;
}

export interface EntregaEnPantalla {
  readonly id: string;
  readonly estado: string;
  readonly etiqueta: string;
  readonly codigo: string;
  readonly pedidoId: string | null;
  readonly estadoDePedido: string;
  readonly cliente: string;
  readonly telefono: string | null;
  readonly direccion: string | null;
  readonly referencia: string | null;
  readonly sucursal: string;
  readonly repartidorId: string | null;
  readonly repartidor: string | null;
  readonly enlace: string | null;
  readonly sePuedeAsignar: boolean;
  readonly sePuedeCambiarDireccion: boolean;
  readonly aviso: string | null;
  readonly acciones: readonly Accion[];
}

type Resultado = Awaited<ReturnType<typeof cambiarDireccionDeEntrega>> | Awaited<ReturnType<typeof cambiarEstadoDeLaEntrega>>;

const colorDeEstado: Readonly<Record<string, string>> = {
  pendiente: paleta.aviso,
  asignada: paleta.neutro,
  en_camino: paleta.aviso,
  entregada: paleta.exito,
  fallida: paleta.error,
  cancelada: paleta.neutro,
};

const claseDeCampo = "w-full rounded-xl border border-border bg-background px-4 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const claseDeEnlace = `inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold ${paleta.enlace}`;

export function TarjetaDeEntrega({ entrega, repartidores }: { readonly entrega: EntregaEnPantalla; readonly repartidores: readonly { readonly id: string; readonly nombre: string }[] }) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [elegida, setElegida] = useState<Accion | null>(null);
  const [motivo, setMotivo] = useState("");
  const [repartidorId, setRepartidorId] = useState("");
  const [direccion, setDireccion] = useState<string | null>(null);
  const [referencia, setReferencia] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();
  const idDeLaHoja = `hoja-${entrega.id}`;

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo === null) return;
    if (elegida !== null && !dialogo.open) dialogo.showModal();
    if (elegida === null && dialogo.open) dialogo.close();
  }, [elegida]);

  function cerrar() {
    setElegida(null);
    setMotivo("");
    setError(null);
  }

  function enviar(accion: () => Promise<Resultado>, alLograrlo: () => void) {
    setError(null);
    iniciarTransicion(async () => {
      const resultado = await accion();
      if (resultado.ok) {
        alLograrlo();
      } else {
        setError(resultado.error === "entrada_invalida" ? (resultado.detalle ?? textos.fallido) : (textosDeRechazoDeEntrega[resultado.detalle ?? ""] ?? textos.fallido));
      }
      router.refresh();
    });
  }

  function cambiarEstado(accion: Accion) {
    const texto = motivo.trim();
    enviar(() => cambiarEstadoDeLaEntrega({ entregaId: entrega.id, a: accion.a, ...(texto === "" ? {} : { motivo: texto }) }), cerrar);
  }

  function elegir(accion: Accion) {
    setError(null);
    if (accion.confirmacion === null && accion.motivo === "sin") {
      cambiarEstado(accion);
    } else {
      setElegida(accion);
    }
  }

  async function copiar(enlace: string) {
    await navigator.clipboard.writeText(new URL(enlace, window.location.origin).href);
    setCopiado(true);
  }

  return (
    <article aria-label={`Entrega ${entrega.codigo}`} className="rounded-xl border border-border bg-card p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold break-words">{entrega.cliente}</h2>
          <p className="text-xs text-muted-foreground">
            {entrega.codigo} · {entrega.sucursal} · Pedido {entrega.estadoDePedido.toLowerCase()}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${colorDeEstado[entrega.estado] ?? paleta.neutro}`}>{entrega.etiqueta}</span>
      </div>

      {entrega.direccion === null ? null : (
        <p className="mt-3 flex items-start gap-1.5 break-words">
          <MapPin aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0">{entrega.direccion}</span>
        </p>
      )}
      {entrega.referencia === null ? null : <p className="mt-1 break-words text-sm text-muted-foreground">Referencia: {entrega.referencia}</p>}
      {entrega.repartidor === null ? null : (
        <p className="mt-1 text-sm text-muted-foreground">
          {textos.repartidor}: {entrega.repartidor}
        </p>
      )}
      {entrega.aviso === null ? null : <p className={`mt-3 rounded-xl px-4 py-3 text-sm font-semibold ${paleta.aviso}`}>{entrega.aviso}</p>}

      <div className="flex flex-wrap items-center gap-x-5">
        {entrega.telefono === null ? null : (
          <a href={`tel:${entrega.telefono.replace(/[^0-9+]/g, "")}`} className={claseDeEnlace}>
            <Phone aria-hidden="true" className="size-4" />
            {textos.llamar} {entrega.telefono}
          </a>
        )}
        {entrega.pedidoId === null ? null : (
          <Link href={`/pedidos/${entrega.pedidoId}`} className={claseDeEnlace}>
            Ver pedido
          </Link>
        )}
        {entrega.enlace === null ? null : (
          <>
            <Link href={entrega.enlace} className={claseDeEnlace}>
              {textos.seguimiento}
            </Link>
            <button type="button" className={claseDeEnlace} onClick={() => void copiar(entrega.enlace ?? "")}>
              {copiado ? textos.enlaceCopiado : textos.copiarEnlace}
            </button>
          </>
        )}
      </div>

      {entrega.sePuedeAsignar ? (
        repartidores.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{textos.sinRepartidores}</p>
        ) : (
          <form
            className="mt-3 flex gap-2"
            onSubmit={(evento) => {
              evento.preventDefault();
              enviar(
                () => asignarRepartidorDeEntrega({ entregaId: entrega.id, repartidorId }),
                () => {
                  setRepartidorId("");
                },
              );
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">{textos.repartidor}</span>
              <select value={repartidorId} onChange={(evento) => { setRepartidorId(evento.target.value); }} required className={`h-12 ${claseDeCampo}`}>
                <option value="">{textos.elegirRepartidor}</option>
                {repartidores.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" size="lg" disabled={enCurso || repartidorId === ""}>
              {textos.asignar}
            </Button>
          </form>
        )
      ) : null}

      {entrega.acciones.length === 0 ? null : (
        <div className="mt-3 flex flex-col gap-2 md:flex-row md:flex-wrap">
          {entrega.acciones.map((accion) => (
            <Button
              key={accion.a}
              size="lg"
              variant={accion.a === "cancelada" || accion.a === "fallida" ? "destructive" : accion.a === "pendiente" ? "outline" : "default"}
              disabled={enCurso}
              onClick={() => { elegir(accion); }}
            >
              {accion.boton}
            </Button>
          ))}
        </div>
      )}

      {!entrega.sePuedeCambiarDireccion ? null : direccion === null ? (
        <button type="button" className={`mt-1 ${claseDeEnlace}`} onClick={() => { setDireccion(entrega.direccion ?? ""); setReferencia(entrega.referencia ?? ""); }}>
          {textos.cambiarDireccion}
        </button>
      ) : (
        <form
          className="mt-3 grid gap-2"
          onSubmit={(evento) => {
            evento.preventDefault();
            enviar(
              () => cambiarDireccionDeEntrega({ entregaId: entrega.id, direccion, referencia }),
              () => {
                setDireccion(null);
              },
            );
          }}
        >
          <label className="grid gap-1.5 text-sm font-semibold">
            {textos.direccion}
            <textarea value={direccion} onChange={(evento) => { setDireccion(evento.target.value); }} required minLength={largoMinimoDeDireccion} maxLength={largoMaximoDeDireccion} rows={3} className={`py-3 ${claseDeCampo}`} />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            {textos.referencia}
            <input value={referencia} onChange={(evento) => { setReferencia(evento.target.value); }} maxLength={largoMaximoDeReferencia} className={`h-12 ${claseDeCampo}`} />
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => { setDireccion(null); }}>
              {textos.volver}
            </Button>
            <Button type="submit" disabled={enCurso}>
              {textos.guardarDireccion}
            </Button>
          </div>
        </form>
      )}

      {error !== null && elegida === null ? (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <dialog
        ref={hoja}
        aria-labelledby={idDeLaHoja}
        onClose={cerrar}
        className="m-0 mt-auto w-full max-w-none rounded-t-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/40 md:m-auto md:max-w-md md:rounded-xl md:p-6"
      >
        {elegida === null ? null : (
          <form
            className="grid gap-4"
            onSubmit={(evento) => {
              evento.preventDefault();
              cambiarEstado(elegida);
            }}
          >
            <h2 id={idDeLaHoja} className="text-xl font-semibold">
              {elegida.boton}
            </h2>
            {elegida.confirmacion === null ? null : <p className="text-sm text-muted-foreground">{elegida.confirmacion}</p>}
            {elegida.motivo === "sin" ? null : (
              <label className="grid gap-1.5 text-sm font-semibold">
                {textos.motivo}
                <textarea value={motivo} onChange={(evento) => { setMotivo(evento.target.value); }} required maxLength={largoMaximoDeMotivo} rows={3} className={`py-3 ${claseDeCampo}`} />
              </label>
            )}
            {error === null ? null : (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
              <Button type="button" size="lg" variant="outline" onClick={cerrar} disabled={enCurso}>
                {textos.volver}
              </Button>
              <Button type="submit" size="lg" disabled={enCurso || (elegida.motivo === "obligatorio" && motivo.trim() === "")}>
                {enCurso ? textos.guardando : textos.confirmar}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </article>
  );
}
