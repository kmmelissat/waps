"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { textoDeRechazoDesconocido } from "@/config/rechazos";
import { textosDeMoverExistencias as textos, textosDeRechazoDeExistencias } from "@/config/textos-de-existencias";
import { ajustarExistencia, trasladarExistencia } from "@/servidor/acciones/existencias";
import { Button } from "../_componentes/ui/button";

interface Sucursal {
  readonly id: string;
  readonly nombre: string;
}

interface Producto {
  readonly productoId: string;
  readonly sku: string;
  readonly nombre: string;
  readonly porSucursal: Readonly<Record<string, { readonly disponible: number; readonly reservada: number }>>;
}

interface Props {
  readonly productos: readonly Producto[];
  readonly sucursales: readonly Sucursal[];
  readonly destinos: readonly Sucursal[];
}

type Modo = "ajustar" | "trasladar";

const campo = "h-12 rounded-xl border border-border bg-background px-4 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function MoverExistencias({ productos, sucursales, destinos }: Props) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [abierta, setAbierta] = useState(false);
  const [modo, setModo] = useState<Modo>("ajustar");
  const [productoId, setProductoId] = useState("");
  const [sucursalId, setSucursalId] = useState("");
  const [destinoId, setDestinoId] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo === null) return;
    if (abierta && !dialogo.open) dialogo.showModal();
    if (!abierta && dialogo.open) dialogo.close();
  }, [abierta]);

  const producto = productos.find((p) => p.productoId === productoId);
  const origen = sucursales.some((s) => s.id === sucursalId) ? sucursalId : (sucursales[0]?.id ?? "");
  const destino = destinos.find((s) => s.id === destinoId && s.id !== origen)?.id ?? destinos.find((s) => s.id !== origen)?.id ?? "";
  const existente = producto?.porSucursal[origen];
  const total = existente === undefined ? 0 : existente.disponible + existente.reservada;
  const numero = cantidad.trim() === "" ? Number.NaN : Number(cantidad);
  const faltaAlgo = producto === undefined || !Number.isInteger(numero) || numero < (modo === "ajustar" ? 0 : 1) || (modo === "ajustar" ? motivo.trim() === "" : destino === "");

  function cerrar() {
    setAbierta(false);
    setError(null);
    setCantidad("");
    setMotivo("");
  }

  function guardar() {
    if (producto === undefined) return;
    iniciarTransicion(async () => {
      const resultado =
        modo === "ajustar"
          ? await ajustarExistencia({ productoId: producto.productoId, sucursalId: origen, cantidadNueva: numero, motivo })
          : await trasladarExistencia({ productoId: producto.productoId, origenId: origen, destinoId: destino, cantidad: numero });
      if (resultado.ok) {
        setAviso(modo === "ajustar" ? textos.ajustado : textos.trasladado);
        cerrar();
        router.refresh();
      } else {
        setError(textosDeRechazoDeExistencias[resultado.detalle ?? ""] ?? textoDeRechazoDesconocido);
      }
    });
  }

  return (
    <div className="mt-7">
      <Button
        variant="outline"
        className="w-full sm:w-auto"
        onClick={() => {
          setAviso(null);
          setAbierta(true);
        }}
      >
        {textos.abrir}
      </Button>
      {aviso === null ? null : (
        <p role="status" className="mt-3 text-sm font-medium text-muted-foreground">
          {aviso}
        </p>
      )}
      <dialog
        ref={hoja}
        aria-labelledby="titulo-de-mover"
        onClose={cerrar}
        className="m-0 mt-auto w-full max-w-none rounded-t-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/40 md:m-auto md:max-w-md md:rounded-xl md:p-6"
      >
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            guardar();
          }}
          className="grid gap-4"
        >
          <h2 id="titulo-de-mover" className="text-xl font-semibold">
            {textos.abrir}
          </h2>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de movimiento">
            {(["ajustar", "trasladar"] as const).map((clave) => (
              <button
                key={clave}
                type="button"
                aria-pressed={modo === clave}
                onClick={() => {
                  setModo(clave);
                  setError(null);
                }}
                className="min-h-11 rounded-xl border border-border bg-white px-4 text-sm font-semibold aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {textos[clave]}
              </button>
            ))}
          </div>
          <label className="grid gap-1.5 text-sm font-semibold">
            {textos.producto}
            <select
              value={productoId}
              onChange={(evento) => {
                setProductoId(evento.target.value);
              }}
              className={campo}
              required
            >
              <option value="" disabled>
                Elige un producto
              </option>
              {productos.map((p) => (
                <option key={p.productoId} value={p.productoId}>
                  {p.nombre} · {p.sku}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            {modo === "ajustar" ? textos.sucursal : textos.origen}
            <select
              value={origen}
              onChange={(evento) => {
                setSucursalId(evento.target.value);
              }}
              className={campo}
            >
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </label>
          {modo === "trasladar" ? (
            <label className="grid gap-1.5 text-sm font-semibold">
              {textos.destino}
              <select
                value={destino}
                onChange={(evento) => {
                  setDestinoId(evento.target.value);
                }}
                className={campo}
              >
                {destinos
                  .filter((s) => s.id !== origen)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}
          <label className="grid gap-1.5 text-sm font-semibold">
            {modo === "ajustar" ? textos.cantidadNueva : textos.cantidad}
            <input
              type="number"
              inputMode="numeric"
              min={modo === "ajustar" ? 0 : 1}
              step={1}
              value={cantidad}
              onChange={(evento) => {
                setCantidad(evento.target.value);
              }}
              className={campo}
              required
            />
            {producto === undefined ? null : (
              <span className="text-xs font-normal text-muted-foreground">
                Ahora: {total} ({existente?.reservada ?? 0} reservadas)
              </span>
            )}
          </label>
          {modo === "ajustar" ? (
            <label className="grid gap-1.5 text-sm font-semibold">
              {textos.motivo}
              <textarea
                value={motivo}
                onChange={(evento) => {
                  setMotivo(evento.target.value);
                }}
                maxLength={200}
                rows={2}
                required
                className="rounded-xl border border-border bg-background px-4 py-3 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
              <span className="text-xs font-normal text-muted-foreground">{textos.ayudaDelMotivo}</span>
            </label>
          ) : null}
          {error === null ? null : (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <Button type="button" size="lg" variant="outline" onClick={cerrar} disabled={enCurso}>
              {textos.volver}
            </Button>
            <Button type="submit" size="lg" disabled={enCurso || faltaAlgo}>
              {enCurso ? textos.guardando : textos[modo]}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
