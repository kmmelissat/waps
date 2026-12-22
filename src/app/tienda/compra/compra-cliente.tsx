"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { textoDeRechazoDeLaTiendaDesconocido, textosDeModalidad, textosDeRechazoDeLaTienda } from "@/config/tienda";
import { validarDatosDeCompra, type ErroresDeCompra } from "@/dominio/compra";
import { crearPedidoDeLaTienda } from "@/servidor/acciones/compra";
import { validarCarritoDeLaTienda } from "@/servidor/acciones/tienda";
import { paleta } from "../../_componentes/paleta";
import { Button, buttonVariants } from "../../_componentes/ui/button";
import { claveGuardadaParaLaFirma } from "./clave-guardada";
import { useCarrito, useMontado, vaciarCarrito } from "../../_componentes/tienda/carrito/almacen";

type Revision = Extract<Awaited<ReturnType<typeof validarCarritoDeLaTienda>>, { readonly ok: true }>["datos"];

const titulosDeLosPasos = ["Tus datos", "Dónde y cuándo", "Revisa y reserva"] as const;
const claveGuardada = "clave-de-compra";
const estiloDeCampo =
  "h-12 w-full rounded-xl border border-transparent bg-(--tienda-lienzo) px-4 text-base font-normal outline-none transition-[background-color,box-shadow] duration-200 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-(--tienda-marca) aria-invalid:border-destructive aria-invalid:ring-destructive/30";

function claveParaEstaCompra(firma: string): string {
  const guardada = claveGuardadaParaLaFirma(window.sessionStorage.getItem(claveGuardada), firma);
  if (guardada !== null) {
    return guardada;
  }
  const clave = crypto.randomUUID();
  window.sessionStorage.setItem(claveGuardada, JSON.stringify({ firma, clave }));
  return clave;
}

function Campo({ etiqueta, error, children }: { readonly etiqueta: string; readonly error: string | undefined; readonly children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-semibold">
      {etiqueta}
      {children}
      {error === undefined ? null : (
        <span role="alert" className="text-sm font-medium text-destructive">
          {error}
        </span>
      )}
    </label>
  );
}

export function CompraCliente() {
  const router = useRouter();
  const montado = useMontado();
  const carrito = useCarrito();
  const [revision, setRevision] = useState<Revision | null>(null);
  const [fallo, setFallo] = useState(false);
  const [paso, setPaso] = useState(1);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccion, setDireccion] = useState("");
  const [referencia, setReferencia] = useState("");
  const [sucursalElegida, setSucursalElegida] = useState("");
  const [errores, setErrores] = useState<ErroresDeCompra>({});
  const [enCurso, setEnCurso] = useState(false);
  const [rechazo, setRechazo] = useState<string | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const lineas = carrito.lineas;
  const conEntrega = carrito.modalidad === "entrega";

  useEffect(() => {
    if (lineas.length === 0) {
      setRevision(null);
      return;
    }
    let vigente = true;
    void validarCarritoDeLaTienda({
      lineas: lineas.map((linea) => ({ productoId: linea.productoId, cantidad: linea.cantidad, ...(linea.precioVisto === undefined ? {} : { precioVisto: linea.precioVisto }) })),
    })
      .then((respuesta) => {
        if (!vigente) return;
        if (respuesta.ok) {
          setRevision(respuesta.datos);
          setFallo(false);
        } else {
          setFallo(true);
        }
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
    };
  }, [lineas]);

  useEffect(() => {
    titulo.current?.focus();
  }, [paso]);

  const sucursales = revision?.sucursalesConTodo ?? [];
  const sucursalDeLaCompra = conEntrega ? sucursales[0] : (sucursales.find((s) => s.id === sucursalElegida) ?? sucursales[0]);

  if (!montado) {
    return <p aria-busy="true" className="mt-10 text-muted-foreground">Cargando…</p>;
  }
  if (lineas.length === 0 && !enCurso) {
    return (
      <div className="mt-10 rounded-[28px] bg-(--tienda-lienzo) p-10 text-center">
        <p className="font-semibold">Tu carrito está vacío</p>
        <Link href="/tienda/productos" className={`${buttonVariants({ size: "lg" })} mt-4`}>
          Ver productos
        </Link>
      </div>
    );
  }
  if (fallo) {
    return (
      <div className="mt-10 rounded-[28px] bg-(--tienda-lienzo) p-8 text-center">
        <p className="font-semibold">No pudimos revisar tu carrito</p>
        <Link href="/tienda/carrito" className={`${buttonVariants({ size: "lg" })} mt-4`}>
          Volver al carrito
        </Link>
      </div>
    );
  }
  if (revision === null) {
    return <p aria-busy="true" className="mt-10 text-muted-foreground">Revisando tu carrito…</p>;
  }
  if (!revision.puedeContinuar || sucursalDeLaCompra === undefined) {
    return (
      <div className="mt-10 rounded-[28px] bg-(--tienda-lienzo) p-8 text-center">
        <p className="font-semibold">{textosDeRechazoDeLaTienda["carrito_invalido"]}</p>
        <Link href="/tienda/carrito" className={`${buttonVariants({ size: "lg" })} mt-4`}>
          Volver al carrito
        </Link>
      </div>
    );
  }

  function continuarDelPrimerPaso() {
    const revisado = validarDatosDeCompra({ nombre, telefono, modalidad: carrito.modalidad, direccion, referencia });
    if (!revisado.ok) {
      setErrores(revisado.errores);
      return;
    }
    setErrores({});
    setPaso(2);
  }

  async function reservar() {
    if (sucursalDeLaCompra === undefined) return;
    setEnCurso(true);
    setRechazo(null);
    try {
      const firma = JSON.stringify([carrito.modalidad, sucursalDeLaCompra.id, lineas.map((l) => [l.productoId, l.cantidad])]);
      const respuesta = await crearPedidoDeLaTienda({
        clave: claveParaEstaCompra(firma),
        lineas: lineas.map((linea) => ({ productoId: linea.productoId, cantidad: linea.cantidad })),
        modalidad: carrito.modalidad,
        ...(conEntrega ? {} : { sucursalId: sucursalDeLaCompra.id }),
        nombre,
        telefono,
        ...(conEntrega ? { direccion, referencia } : {}),
      });
      if (respuesta.ok) {
        window.sessionStorage.removeItem(claveGuardada);
        vaciarCarrito();
        router.push(`/tienda/pedido/${respuesta.datos.codigo}?t=${encodeURIComponent(respuesta.datos.token)}&nuevo=1`);
        return;
      }
      setRechazo(respuesta.error === "rechazado" ? (textosDeRechazoDeLaTienda[respuesta.detalle ?? ""] ?? textoDeRechazoDeLaTiendaDesconocido) : textoDeRechazoDeLaTiendaDesconocido);
    } catch {
      setRechazo(textoDeRechazoDeLaTiendaDesconocido);
    }
    setEnCurso(false);
  }

  return (
    <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_340px] lg:items-start lg:gap-16">
      <div>
        <div role="progressbar" aria-label="Progreso de la compra" aria-valuemin={1} aria-valuemax={3} aria-valuenow={paso} className="h-1.5 w-full rounded-full bg-(--tienda-lienzo)">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(paso / 3) * 100}%` }} />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Paso {paso} de 3
        </p>
        <h2 ref={titulo} tabIndex={-1} className="mt-1 text-2xl font-semibold tracking-tight outline-none">
          {titulosDeLosPasos[paso - 1]}
        </h2>

        {paso === 1 ? (
          <form
            noValidate
            onSubmit={(evento) => {
              evento.preventDefault();
              continuarDelPrimerPaso();
            }}
            className="mt-6 grid gap-4"
          >
            <Campo etiqueta="Nombre" error={errores.nombre}>
              <input value={nombre} onChange={(e) => { setNombre(e.target.value); }} autoComplete="name" maxLength={80} aria-invalid={errores.nombre !== undefined} className={estiloDeCampo} />
            </Campo>
            <Campo etiqueta="Teléfono" error={errores.telefono}>
              <input value={telefono} onChange={(e) => { setTelefono(e.target.value); }} autoComplete="tel" inputMode="tel" maxLength={30} aria-invalid={errores.telefono !== undefined} className={estiloDeCampo} />
            </Campo>
            {conEntrega ? (
              <>
                <Campo etiqueta="Dirección" error={errores.direccion}>
                  <input value={direccion} onChange={(e) => { setDireccion(e.target.value); }} autoComplete="street-address" maxLength={200} aria-invalid={errores.direccion !== undefined} className={estiloDeCampo} />
                </Campo>
                <Campo etiqueta="Referencia (opcional)" error={errores.referencia}>
                  <input value={referencia} onChange={(e) => { setReferencia(e.target.value); }} maxLength={200} aria-invalid={errores.referencia !== undefined} className={estiloDeCampo} />
                </Campo>
              </>
            ) : null}
            <Button type="submit" size="lg" className="mt-2 w-full lg:w-fit">
              Continuar
            </Button>
          </form>
        ) : null}

        {paso === 2 ? (
          <div className="mt-6 grid gap-6">
            {conEntrega ? (
              <p className="rounded-2xl bg-(--tienda-lienzo) px-4 py-4 text-sm">
                {textosDeModalidad.entrega} desde <b className="font-semibold">{sucursalDeLaCompra.nombre}</b>.
              </p>
            ) : (
              <fieldset className="grid gap-2">
                <legend className="mb-1 text-sm text-muted-foreground">Estas sucursales tienen todo lo que pediste.</legend>
                {sucursales.map((sucursal) => (
                  <label
                    key={sucursal.id}
                    className="relative flex min-h-14 items-center gap-3 rounded-2xl bg-(--tienda-lienzo) px-4 py-2 ring-2 ring-transparent transition-shadow duration-200 has-checked:bg-white has-checked:ring-(--tienda-marca-texto) has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                  >
                    <input
                      type="radio"
                      name="sucursal"
                      value={sucursal.id}
                      checked={sucursal.id === sucursalDeLaCompra.id}
                      onChange={() => { setSucursalElegida(sucursal.id); }}
                      className="peer absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                    <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full border border-foreground/30 peer-checked:border-(--tienda-marca-texto) peer-checked:after:size-2.5 peer-checked:after:rounded-full peer-checked:after:bg-(--tienda-marca-texto)" />
                    <span className="text-sm font-semibold">{sucursal.nombre}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <div className="flex flex-col-reverse gap-3 md:flex-row">
              <Button size="lg" variant="outline" onClick={() => { setPaso(1); }}>
                Atrás
              </Button>
              <Button size="lg" onClick={() => { setPaso(3); }}>
                Continuar
              </Button>
            </div>
          </div>
        ) : null}

        {paso === 3 ? (
          <div className="mt-6 grid gap-6">
            <p className={`rounded-xl px-4 py-3 text-sm font-medium ${paleta.aviso}`}>Demo: no se cobra nada. Reservamos tu pedido y en la pantalla siguiente confirmas un pago de prueba.</p>
            <dl className="grid gap-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">A nombre de</dt>
                <dd className="text-right font-semibold">{nombre.trim()}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{conEntrega ? "Entrega local desde" : "Recoges en"}</dt>
                <dd className="text-right font-semibold">{sucursalDeLaCompra.nombre}</dd>
              </div>
              {conEntrega ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Dirección</dt>
                  <dd className="text-right font-semibold">{direccion.trim()}</dd>
                </div>
              ) : null}
            </dl>
            {rechazo === null ? null : (
              <div role="alert" className="rounded-xl border border-destructive/40 px-4 py-3 text-sm font-medium text-destructive">
                <p>{rechazo}</p>
                <Link href="/tienda/carrito" className="mt-1 inline-flex min-h-11 items-center font-semibold underline">
                  Volver al carrito
                </Link>
              </div>
            )}
            <div className="flex flex-col-reverse gap-3 md:flex-row">
              <Button size="lg" variant="outline" disabled={enCurso} onClick={() => { setPaso(2); }}>
                Atrás
              </Button>
              <Button size="lg" disabled={enCurso} onClick={() => void reservar()}>
                {enCurso ? "Reservando…" : "Reservar mi pedido"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <aside aria-label="Resumen de tu pedido" className="rounded-[28px] bg-(--tienda-lienzo) p-6 lg:sticky lg:top-24">
        <h2 className="text-lg font-semibold">Tu pedido</h2>
        <ul className="mt-4 grid gap-3 text-sm">
          {revision.lineas.map((linea) => (
            <li key={linea.productoId} className="flex justify-between gap-4">
              <span>
                {linea.cantidad} × {linea.nombre}
              </span>
              <span className="shrink-0 tabular-nums">{linea.subtotal}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-baseline justify-between border-t border-black/5 pt-4">
          <span className="font-semibold">Total</span>
          <b data-testid="total-de-la-compra" className="text-xl font-semibold tabular-nums">
            {revision.total}
          </b>
        </div>
      </aside>
    </div>
  );
}
