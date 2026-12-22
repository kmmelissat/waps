"use client";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { etiquetasDeEstadoDePedido } from "@/config/estados";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { datosDelFormularioDeProducto, fichaDelProducto, productoParaEditar } from "@/servidor/acciones/productos";
import { listarOrdenes } from "@/servidor/acciones/compras";
import { AccionesDeOrden } from "../compras/acciones-de-orden";
import { InsigniaDeEstado, MiniaturaDeProducto } from "../_componentes/panel/piezas";
import { FormularioDeProducto } from "./productos/formulario-de-producto";
import { FotosDelProducto } from "./productos/fotos-del-producto";

export type PestanaDelProducto = "resumen" | "ventas" | "movimientos" | "compras" | "editar";

const pestanas: readonly { readonly clave: PestanaDelProducto; readonly etiqueta: string }[] = [
  { clave: "resumen", etiqueta: "Resumen" },
  { clave: "ventas", etiqueta: "Ventas" },
  { clave: "movimientos", etiqueta: "Movimientos" },
  { clave: "compras", etiqueta: "Compras" },
  { clave: "editar", etiqueta: "Editar" },
];

const etiquetasDeMovimiento: Readonly<Record<string, string>> = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste: "Ajuste",
  traslado_entrada: "Traslado recibido",
  traslado_salida: "Traslado enviado",
};

const diasDeVentas = 30;
const fecha = new Intl.DateTimeFormat("es-SV", { dateStyle: "medium" });
const fechaYHora = new Intl.DateTimeFormat("es-SV", { dateStyle: "medium", timeStyle: "short" });

type Dato<T extends (...argumentos: never[]) => Promise<unknown>> = Extract<Awaited<ReturnType<T>>, { ok: true }>["datos"];
type Ficha = Dato<typeof fichaDelProducto>;
type Producto = Dato<typeof productoParaEditar>;
type Formulario = Dato<typeof datosDelFormularioDeProducto>;
type Ordenes = Dato<typeof listarOrdenes>;

interface Carga {
  readonly ficha: Ficha;
  readonly producto: Producto;
  readonly formulario: Formulario;
  readonly ordenes: Ordenes | null;
}

interface Props {
  readonly productoId: string;
  readonly nombre: string;
  readonly sku: string;
  readonly categoria: string;
  readonly foto: string | null;
  readonly icono: string | undefined;
  readonly disponible: number;
  readonly pestanaInicial: PestanaDelProducto;
  readonly refresco: unknown;
  readonly alCerrar: () => void;
}

function Dato({ etiqueta, valor, ayuda }: { readonly etiqueta: string; readonly valor: string; readonly ayuda?: string | undefined }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 text-lg font-bold tabular-nums">{valor}</dd>
      {ayuda === undefined ? null : <dd className="text-xs text-muted-foreground">{ayuda}</dd>}
    </div>
  );
}

function Vacio({ texto }: { readonly texto: string }) {
  return <p className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">{texto}</p>;
}

function Resumen({ carga, disponible }: { readonly carga: Carga; readonly disponible: number }) {
  const { ficha, producto, formulario } = carga;
  const precio = Number(producto.precio);
  const costo = producto.costo === "" ? null : Number(producto.costo);
  const margen = costo === null || precio === 0 ? null : Math.round(((precio - costo) / precio) * 100);
  const ritmo = ficha.ventas.unidades / diasDeVentas;
  const dias = ritmo === 0 ? null : Math.floor(disponible / ritmo);
  const proveedor = formulario.proveedores.find((p) => p.id === producto.proveedorId)?.nombre ?? "Sin proveedor";
  const porLlegar = (carga.ordenes?.abiertas ?? []).filter((orden) => orden.sku === producto.sku).reduce((suma, orden) => suma + orden.cantidad, 0);
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-3">
        <Dato etiqueta="Precio" valor={formatearUsd(centavos(Math.round(precio * 100)))} />
        <Dato etiqueta="Costo" valor={costo === null ? "Sin costo" : formatearUsd(centavos(Math.round(costo * 100)))} ayuda={margen === null ? undefined : `Margen ${margen}%`} />
        <Dato etiqueta={`Vendidas en ${diasDeVentas} días`} valor={String(ficha.ventas.unidades)} />
        <Dato etiqueta="Alcanza para" valor={dias === null ? "Sin ventas" : `${dias} días`} ayuda={dias === null ? undefined : "Al ritmo de los últimos 30 días"} />
        <Dato etiqueta="Por llegar" valor={String(porLlegar)} ayuda="En órdenes de compra abiertas" />
        <Dato etiqueta="Proveedor" valor={proveedor} />
      </dl>
      <section aria-labelledby="existencias-titulo">
        <h3 id="existencias-titulo" className="text-sm font-semibold">
          Existencias por sucursal
        </h3>
        <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
          {ficha.existencias.map((fila) => (
            <li key={fila.sucursalId} className="flex min-h-11 items-center justify-between gap-3 px-4 text-sm">
              <span>{fila.sucursal}</span>
              <span className="tabular-nums">
                <b>{fila.disponible}</b>
                {fila.reservada > 0 ? <small className="ml-2 text-muted-foreground">R {fila.reservada}</small> : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Ventas({ ficha }: { readonly ficha: Ficha }) {
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-3">
        <Dato etiqueta="Unidades vendidas" valor={String(ficha.ventas.unidades)} ayuda={`Últimos ${diasDeVentas} días`} />
        <Dato etiqueta="Ingresos" valor={formatearUsd(centavos(ficha.ventas.ingresosCentavos))} ayuda={`Últimos ${diasDeVentas} días`} />
      </dl>
      <section aria-labelledby="pedidos-titulo">
        <h3 id="pedidos-titulo" className="text-sm font-semibold">
          Pedidos recientes
        </h3>
        {ficha.ventas.recientes.length === 0 ? (
          <div className="mt-2">
            <Vacio texto="Todavía no hay ventas de este producto en este período." />
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
            {ficha.ventas.recientes.map((venta) => (
              <li key={`${venta.codigo}-${venta.pagadoEn.getTime()}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="min-w-0">
                  <b className="block">{venta.codigo}</b>
                  <small className="text-muted-foreground">{fecha.format(venta.pagadoEn)}</small>
                </span>
                <InsigniaDeEstado estado={venta.estado} etiqueta={etiquetasDeEstadoDePedido[venta.estado] ?? venta.estado} />
                <span className="tabular-nums">
                  {venta.cantidad} × {formatearUsd(centavos(venta.precioCentavos))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Movimientos({ ficha }: { readonly ficha: Ficha }) {
  if (ficha.movimientos.length === 0) {
    return <Vacio texto="Este producto todavía no tiene movimientos." />;
  }
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {ficha.movimientos.map((movimiento) => (
        <li key={movimiento.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
          <span className="min-w-0">
            <b className="block">{etiquetasDeMovimiento[movimiento.tipo] ?? movimiento.tipo}</b>
            <small className="block text-muted-foreground">
              {movimiento.sucursal} · {fechaYHora.format(movimiento.creadoEn)}
            </small>
            {movimiento.motivo === null ? null : <small className="block break-words text-muted-foreground">{movimiento.motivo}</small>}
          </span>
          <b className={`tabular-nums ${movimiento.cantidad < 0 ? "text-muted-foreground" : ""}`}>{movimiento.cantidad > 0 ? `+${movimiento.cantidad}` : movimiento.cantidad}</b>
        </li>
      ))}
    </ul>
  );
}

function Compras({ ordenes, sku }: { readonly ordenes: Ordenes | null; readonly sku: string }) {
  if (ordenes === null) {
    return <Vacio texto="No se pudieron cargar las órdenes de compra." />;
  }
  const filas = [...ordenes.abiertas.map((orden) => ({ orden, abierta: true })), ...ordenes.cerradas.map((orden) => ({ orden, abierta: false }))].filter((fila) => fila.orden.sku === sku);
  if (filas.length === 0) {
    return <Vacio texto="Este producto no tiene órdenes de compra." />;
  }
  return (
    <ul className="grid gap-3">
      {filas.map(({ orden, abierta }) => (
        <li key={orden.id} className="rounded-xl border border-border p-4 text-sm">
          <div className="flex items-start justify-between gap-3">
            <span className="min-w-0">
              <b className="block break-words">{orden.proveedor}</b>
              <small className="text-muted-foreground">
                {orden.sucursal} · {orden.fecha}
              </small>
            </span>
            <InsigniaDeEstado estado={orden.estado} etiqueta={orden.estadoTexto} />
          </div>
          <p className="mt-2 tabular-nums">
            {orden.cantidad} unidades · {orden.costoEstimado}
          </p>
          {abierta ? <AccionesDeOrden ordenId={orden.id} producto={orden.producto} cantidad={orden.cantidad} porUnidad={orden.porUnidad} etiquetaIdentificador={orden.etiquetaIdentificador} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function PanelDelProducto({ productoId, nombre, sku, categoria, foto, icono, disponible, pestanaInicial, refresco, alCerrar }: Props) {
  const hoja = useRef<HTMLDialogElement>(null);
  const [pestana, setPestana] = useState<PestanaDelProducto>(pestanaInicial);
  const [carga, setCarga] = useState<Carga | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo !== null && !dialogo.open) {
      dialogo.showModal();
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    void Promise.all([fichaDelProducto({ id: productoId }), productoParaEditar({ id: productoId }), datosDelFormularioDeProducto({}), listarOrdenes({})]).then(([ficha, producto, formulario, ordenes]) => {
      if (!vigente) {
        return;
      }
      if (!ficha.ok || !producto.ok || !formulario.ok) {
        setFallo(true);
        return;
      }
      setFallo(false);
      setCarga({ ficha: ficha.datos, producto: producto.datos, formulario: formulario.datos, ordenes: ordenes.ok ? ordenes.datos : null });
    });
    return () => {
      vigente = false;
    };
  }, [productoId, refresco]);

  return (
    <dialog
      ref={hoja}
      aria-label={`Detalle de ${nombre}`}
      onClose={alCerrar}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) {
          evento.currentTarget.close();
        }
      }}
      className="fixed inset-y-0 right-0 m-0 ml-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-background p-0 text-foreground backdrop:bg-black/30 sm:w-[640px] lg:w-[720px]"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-start gap-3 border-b border-border p-4 sm:p-5">
          <MiniaturaDeProducto foto={foto} icono={icono} nombre={nombre} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg leading-snug font-bold break-words">{nombre}</h2>
            <p className="text-sm text-muted-foreground">
              {sku} · {categoria} · {disponible} disponibles
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              hoja.current?.close();
            }}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-border bg-white"
          >
            <X aria-hidden="true" className="size-5" />
            <span className="sr-only">Cerrar</span>
          </button>
        </header>
        <div role="tablist" aria-label="Secciones del producto" className="flex gap-1 overflow-x-auto border-b border-border px-2 sm:px-4">
          {pestanas.map((p) => (
            <button
              key={p.clave}
              type="button"
              role="tab"
              id={`pestana-${p.clave}`}
              aria-selected={pestana === p.clave}
              aria-controls="contenido-del-producto"
              onClick={() => {
                setPestana(p.clave);
              }}
              className="-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 border-transparent px-3 text-sm font-semibold whitespace-nowrap text-muted-foreground aria-selected:border-foreground aria-selected:text-foreground"
            >
              {p.etiqueta}
            </button>
          ))}
        </div>
        <div id="contenido-del-producto" role="tabpanel" aria-labelledby={`pestana-${pestana}`} className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {fallo ? (
            <p role="alert" className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
              No se pudo cargar el producto. Cierra el panel e inténtalo de nuevo.
            </p>
          ) : carga === null ? (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              Cargando…
            </p>
          ) : pestana === "resumen" ? (
            <Resumen carga={carga} disponible={disponible} />
          ) : pestana === "ventas" ? (
            <Ventas ficha={carga.ficha} />
          ) : pestana === "movimientos" ? (
            <Movimientos ficha={carga.ficha} />
          ) : pestana === "compras" ? (
            <Compras ordenes={carga.ordenes} sku={sku} />
          ) : (
            <div className="[&_form]:mt-0 [&_section]:max-w-none">
              <FormularioDeProducto categorias={carga.formulario.categorias} proveedores={carga.formulario.proveedores} inicial={carga.producto} />
              <FotosDelProducto productoId={productoId} colores={carga.producto.colores} fotos={carga.ficha.fotos} fotoDeArchivo={carga.ficha.fotoDeArchivo} />
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
