"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { textoDeRechazoDesconocido, textosDeRechazo } from "@/config/rechazos";
import { productosParaPedido } from "@/servidor/acciones/panel";
import { crearPedidoDeSucursal } from "@/servidor/acciones/pedidos";
import { Button } from "../_componentes/ui/button";

interface Sucursal {
  readonly id: string;
  readonly nombre: string;
}

interface Producto {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly tipo: "cantidad" | "unidad";
  readonly precio: string;
  readonly disponible: number;
  readonly unidades: readonly { readonly id: string; readonly identificador: string }[];
}

type Linea =
  | { readonly tipo: "cantidad"; readonly productoId: string; readonly nombre: string; readonly cantidad: number }
  | { readonly tipo: "unidad"; readonly unidadId: string; readonly productoId: string; readonly nombre: string; readonly identificador: string };

const estiloDeCampo =
  "h-11 w-full rounded-xl border border-border bg-background px-4 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function NuevoPedido({ sucursales }: { readonly sucursales: readonly Sucursal[] }) {
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const [abierta, setAbierta] = useState(false);
  const [sucursalId, setSucursalId] = useState(sucursales.length === 1 ? (sucursales[0]?.id ?? "") : "");
  const [cliente, setCliente] = useState("");
  const [telefono, setTelefono] = useState("");
  const [productos, setProductos] = useState<readonly Producto[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [productoId, setProductoId] = useState("");
  const [cantidad, setCantidad] = useState("1");
  const [unidadId, setUnidadId] = useState("");
  const [lineas, setLineas] = useState<readonly Linea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  useEffect(() => {
    const dialogo = hoja.current;
    if (dialogo === null) return;
    if (abierta && !dialogo.open) dialogo.showModal();
    if (!abierta && dialogo.open) dialogo.close();
  }, [abierta]);

  useEffect(() => {
    if (!abierta || sucursalId === "") return;
    let vigente = true;
    setCargandoProductos(true);
    void productosParaPedido({ sucursalId })
      .then((resultado) => {
        if (!vigente) return;
        if (resultado.ok) {
          setProductos(resultado.datos);
        } else {
          setProductos([]);
          setError(resultado.error === "sin_sesion" ? "Tu sesión terminó. Entra otra vez." : "No pudimos cargar los productos");
        }
      })
      .finally(() => {
        if (vigente) setCargandoProductos(false);
      });
    return () => {
      vigente = false;
    };
  }, [abierta, sucursalId]);

  const producto = productos.find((p) => p.id === productoId);

  function cerrar() {
    setAbierta(false);
    setError(null);
  }

  function cambiarSucursal(nueva: string) {
    setSucursalId(nueva);
    setProductos([]);
    setProductoId("");
    setUnidadId("");
    setLineas([]);
    setError(null);
  }

  function elegirProducto(nuevo: string) {
    setProductoId(nuevo);
    setUnidadId("");
    setCantidad("1");
    setError(null);
  }

  const cantidadNumerica = Number(cantidad);
  const puedeAgregar =
    producto !== undefined && (producto.tipo === "unidad" ? unidadId !== "" : Number.isInteger(cantidadNumerica) && cantidadNumerica >= 1);

  function agregar() {
    if (producto === undefined || !puedeAgregar) return;
    if (producto.tipo === "unidad") {
      const elegida = producto.unidades.find((u) => u.id === unidadId);
      if (elegida !== undefined && !lineas.some((l) => l.tipo === "unidad" && l.unidadId === elegida.id)) {
        setLineas([...lineas, { tipo: "unidad", unidadId: elegida.id, productoId: producto.id, nombre: producto.nombre, identificador: elegida.identificador }]);
      }
    } else if (lineas.some((l) => l.tipo === "cantidad" && l.productoId === producto.id)) {
      setLineas(lineas.map((l) => (l.tipo === "cantidad" && l.productoId === producto.id ? { ...l, cantidad: l.cantidad + cantidadNumerica } : l)));
    } else {
      setLineas([...lineas, { tipo: "cantidad", productoId: producto.id, nombre: producto.nombre, cantidad: cantidadNumerica }]);
    }
    setProductoId("");
    setUnidadId("");
    setCantidad("1");
    setError(null);
  }

  function reservar() {
    iniciarTransicion(async () => {
      setError(null);
      const telefonoLimpio = telefono.trim();
      const resultado = await crearPedidoDeSucursal({
        sucursalId,
        clienteNombre: cliente,
        ...(telefonoLimpio === "" ? {} : { clienteTelefono: telefonoLimpio }),
        lineas: lineas.map((l) => (l.tipo === "unidad" ? { tipo: "unidad", unidadId: l.unidadId } : { tipo: "cantidad", productoId: l.productoId, cantidad: l.cantidad })),
      });
      if (resultado.ok) {
        cerrar();
        router.push(`/pedidos/${resultado.datos.pedidoId}`);
      } else if (resultado.error === "sin_sesion") {
        router.push("/login");
      } else {
        setError(resultado.error === "rechazado" ? (textosDeRechazo[resultado.detalle ?? ""] ?? textoDeRechazoDesconocido) : "No tienes permiso para esto");
      }
    });
  }

  const listo = sucursalId !== "" && cliente.trim() !== "" && lineas.length > 0;

  return (
    <>
      <Button size="lg" onClick={() => { setAbierta(true); }}>
        Nuevo pedido
      </Button>
      <dialog
        ref={hoja}
        aria-labelledby="titulo-nuevo-pedido"
        onClose={() => {
          setAbierta(false);
          setError(null);
        }}
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-xl border border-border bg-card p-5 text-foreground backdrop:bg-black/40 md:m-auto md:max-w-lg md:rounded-xl md:p-6"
      >
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            if (listo) reservar();
          }}
          className="grid gap-4"
        >
          <h2 id="titulo-nuevo-pedido" className="text-xl font-semibold">
            Nuevo pedido
          </h2>
          {sucursales.length > 1 ? (
            <label className="grid gap-1.5 text-sm font-semibold">
              Sucursal
              <select value={sucursalId} onChange={(evento) => { cambiarSucursal(evento.target.value); }} className={estiloDeCampo}>
                <option value="">Elige una sucursal</option>
                {sucursales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold">
              Cliente
              <input value={cliente} onChange={(evento) => { setCliente(evento.target.value); }} maxLength={80} autoComplete="off" className={estiloDeCampo} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Teléfono (opcional)
              <input value={telefono} onChange={(evento) => { setTelefono(evento.target.value); }} maxLength={30} inputMode="tel" autoComplete="off" className={estiloDeCampo} />
            </label>
          </div>

          <fieldset className="grid gap-3 rounded-xl bg-muted/50 p-4 md:grid-cols-[2fr_1fr] [&>button]:md:col-span-2" disabled={sucursalId === ""}>
            <legend className="sr-only">Agregar producto</legend>
            <label className="grid gap-1.5 text-sm font-semibold">
              Producto
              <select value={productoId} onChange={(evento) => { elegirProducto(evento.target.value); }} className={estiloDeCampo}>
                <option value="">{cargandoProductos ? "Cargando…" : productos.length === 0 && sucursalId !== "" ? "No hay productos disponibles" : "Elige un producto"}</option>
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} · {p.precio} · {p.disponible} disp.
                  </option>
                ))}
              </select>
            </label>
            {producto?.tipo === "unidad" ? (
              <label className="grid gap-1.5 text-sm font-semibold">
                Equipo (IMEI)
                <select value={unidadId} onChange={(evento) => { setUnidadId(evento.target.value); }} className={estiloDeCampo}>
                  <option value="">Elige un equipo</option>
                  {producto.unidades.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.identificador}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="grid gap-1.5 text-sm font-semibold">
                Cantidad
                <input type="number" inputMode="numeric" min={1} step={1} value={cantidad} onChange={(evento) => { setCantidad(evento.target.value); }} className={estiloDeCampo} />
              </label>
            )}
            <Button type="button" variant="outline" size="lg" disabled={!puedeAgregar} onClick={agregar}>
              Agregar al pedido
            </Button>
          </fieldset>

          {lineas.length === 0 ? null : (
            <ul aria-label="Productos del pedido nuevo" className="grid gap-2">
              {lineas.map((l) => (
                <li key={l.tipo === "unidad" ? l.unidadId : l.productoId} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-2">
                  <span className="text-sm">
                    <span className="font-semibold">{l.nombre}</span>
                    <span className="block text-muted-foreground">{l.tipo === "unidad" ? `IMEI ${l.identificador}` : `${l.cantidad} ${l.cantidad === 1 ? "unidad" : "unidades"}`}</span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => { setLineas(lineas.filter((otra) => otra !== l)); }}
                    aria-label={l.tipo === "unidad" ? `Quitar ${l.nombre}, IMEI ${l.identificador}` : `Quitar ${l.nombre}`}
                  >
                    Quitar
                  </Button>
                </li>
              ))}
            </ul>
          )}

          {error === null ? null : (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className="sticky -bottom-5 -mx-5 flex flex-col-reverse gap-3 bg-card px-5 pt-3 pb-5 md:-bottom-6 md:-mx-6 md:flex-row md:justify-end md:px-6 md:pb-6">
            <Button type="button" size="lg" variant="outline" onClick={cerrar} disabled={enCurso}>
              Volver
            </Button>
            <Button type="submit" size="lg" disabled={enCurso || !listo}>
              {enCurso ? "Reservando…" : "Reservar"}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
