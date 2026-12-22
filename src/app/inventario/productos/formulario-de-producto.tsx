"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { textoDeRechazoDesconocido } from "@/config/rechazos";
import { colorInicialDeProducto as colorInicial } from "@/config/colores-de-producto";
import { maximoDeColores, maximoDeEspecificaciones } from "@/dominio/ficha-de-producto";
import { textosDeProducto as textos, textosDeRechazoDeProducto } from "@/config/textos-de-producto";
import { crearProducto, editarProducto } from "@/servidor/acciones/productos";
import { Button } from "../../_componentes/ui/button";

interface Campo {
  readonly clave: string;
  readonly etiqueta: string;
  readonly tipo: "texto" | "numero" | "opcion" | "fecha";
  readonly obligatorio: boolean;
  readonly opciones?: readonly string[] | undefined;
}

interface Categoria {
  readonly id: string;
  readonly nombre: string;
  readonly campos: readonly Campo[];
}

interface Valores {
  readonly id?: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoriaId: string;
  readonly proveedorId: string | null;
  readonly precio: string;
  readonly activo: boolean;
  readonly atributos: Readonly<Record<string, string>>;
  readonly descripcion: string;
  readonly colores: readonly { readonly nombre: string; readonly hex: string }[];
  readonly especificaciones: readonly { readonly etiqueta: string; readonly valor: string }[];
}

interface Props {
  readonly categorias: readonly Categoria[];
  readonly proveedores: readonly { readonly id: string; readonly nombre: string }[];
  readonly inicial?: Valores | undefined;
}

const campoBase = "h-12 w-full rounded-xl border border-border bg-background px-4 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const etiquetaBase = "flex flex-col gap-1.5 text-sm font-semibold";
const ayudaBase = "text-xs font-normal text-muted-foreground";

const tipoDeEntrada = { texto: "text", numero: "number", fecha: "date", opcion: "text" } as const;

export function FormularioDeProducto({ categorias, proveedores, inicial }: Props) {
  const router = useRouter();
  const editando = inicial?.id !== undefined;
  const [sku, setSku] = useState(inicial?.sku ?? "");
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [categoriaId, setCategoriaId] = useState(inicial?.categoriaId ?? categorias[0]?.id ?? "");
  const [proveedorId, setProveedorId] = useState(inicial?.proveedorId ?? "");
  const [precio, setPrecio] = useState(inicial?.precio ?? "");
  const [activo, setActivo] = useState(inicial?.activo ?? true);
  const [atributos, setAtributos] = useState<Readonly<Record<string, string>>>(inicial?.atributos ?? {});
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [colores, setColores] = useState<readonly { readonly nombre: string; readonly hex: string }[]>(inicial?.colores ?? []);
  const [especificaciones, setEspecificaciones] = useState<readonly { readonly etiqueta: string; readonly valor: string }[]>(inicial?.especificaciones ?? []);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  const categoria = categorias.find((c) => c.id === categoriaId);

  const guardar = (evento: React.SyntheticEvent) => {
    evento.preventDefault();
    setError(null);
    setAviso(null);
    iniciarTransicion(async () => {
      const comun = {
        sku,
        nombre,
        proveedorId,
        precio,
        activo,
        atributos,
        descripcion,
        colores: colores.filter((color) => color.nombre.trim() !== ""),
        especificaciones: especificaciones.filter((fila) => fila.etiqueta.trim() !== "" && fila.valor.trim() !== ""),
      };
      const resultado = editando ? await editarProducto({ ...comun, id: inicial.id }) : await crearProducto({ ...comun, categoriaId });
      if (resultado.ok) {
        setAviso(editando ? textos.guardado : textos.creado);
        router.push("/inventario/productos");
        router.refresh();
        return;
      }
      setError(resultado.error === "rechazado" ? (textosDeRechazoDeProducto[resultado.detalle ?? ""] ?? textoDeRechazoDesconocido) : (resultado.detalle ?? textoDeRechazoDesconocido));
    });
  };

  return (
    <form onSubmit={guardar} className="mt-6 grid max-w-3xl gap-5 rounded-2xl bg-white p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={etiquetaBase}>
          {textos.sku}
          <input required value={sku} onChange={(e) => {
              setSku(e.target.value);
            }} className={`${campoBase} uppercase`} autoComplete="off" />
          <span className={ayudaBase}>{textos.ayudaDelSku}</span>
        </label>
        <label className={etiquetaBase}>
          {textos.nombre}
          <input required value={nombre} onChange={(e) => {
              setNombre(e.target.value);
            }} className={campoBase} autoComplete="off" />
        </label>
        <label className={etiquetaBase}>
          {textos.categoria}
          <select
            value={categoriaId}
            disabled={editando}
            onChange={(e) => {
              setCategoriaId(e.target.value);
              setAtributos({});
            }}
            className={`${campoBase} disabled:opacity-60`}
          >
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className={etiquetaBase}>
          {textos.proveedor}
          <select value={proveedorId} onChange={(e) => {
              setProveedorId(e.target.value);
            }} className={campoBase}>
            <option value="">{textos.sinProveedor}</option>
            {proveedores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className={etiquetaBase}>
          {textos.precio}
          <input required inputMode="decimal" value={precio} onChange={(e) => {
              setPrecio(e.target.value);
            }} className={campoBase} autoComplete="off" />
          <span className={ayudaBase}>{textos.ayudaDelPrecio}</span>
        </label>
      </div>

      <fieldset className="grid gap-4 border-t border-border pt-5">
        <legend className="mb-1 text-sm font-semibold">{textos.camposPropios}</legend>
        {categoria === undefined || categoria.campos.length === 0 ? (
          <p className="text-sm text-muted-foreground">{textos.sinCamposPropios}</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {categoria.campos.map((campo) => (
              <label key={campo.clave} className={etiquetaBase}>
                {campo.etiqueta}
                {campo.obligatorio ? <span className={ayudaBase}>{textos.obligatorio}</span> : null}
                {campo.tipo === "opcion" ? (
                  <select
                    required={campo.obligatorio}
                    value={atributos[campo.clave] ?? ""}
                    onChange={(e) => {
                      setAtributos({ ...atributos, [campo.clave]: e.target.value });
                    }}
                    className={campoBase}
                  >
                    <option value="">{textos.elegirOpcion}</option>
                    {(campo.opciones ?? []).map((opcion) => (
                      <option key={opcion} value={opcion}>
                        {opcion}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required={campo.obligatorio}
                    type={tipoDeEntrada[campo.tipo]}
                    step={campo.tipo === "numero" ? "any" : undefined}
                    value={atributos[campo.clave] ?? ""}
                    onChange={(e) => {
                      setAtributos({ ...atributos, [campo.clave]: e.target.value });
                    }}
                    className={campoBase}
                  />
                )}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <label className={`${etiquetaBase} border-t border-border pt-5`}>
        {textos.descripcion}
        <textarea
          value={descripcion}
          maxLength={4000}
          rows={4}
          onChange={(e) => {
            setDescripcion(e.target.value);
          }}
          className={`${campoBase} h-auto py-3`}
        />
        <span className={ayudaBase}>{textos.ayudaDeLaDescripcion}</span>
      </label>

      <fieldset className="grid gap-3 border-t border-border pt-5">
        <legend className="mb-1 text-sm font-semibold">{textos.colores}</legend>
        <p className={ayudaBase}>{textos.ayudaDeLosColores}</p>
        {colores.map((color, posicion) => (
          <div key={posicion} className="flex items-center gap-3">
            <input
              type="color"
              aria-label={`${textos.colores} ${posicion + 1}`}
              value={color.hex}
              onChange={(e) => {
                setColores(colores.map((otro, i) => (i === posicion ? { ...otro, hex: e.target.value } : otro)));
              }}
              className="size-12 shrink-0 cursor-pointer rounded-xl border border-border bg-background p-1"
            />
            <input
              aria-label={textos.nombreDelColor}
              placeholder={textos.nombreDelColor}
              value={color.nombre}
              maxLength={40}
              onChange={(e) => {
                setColores(colores.map((otro, i) => (i === posicion ? { ...otro, nombre: e.target.value } : otro)));
              }}
              className={campoBase}
            />
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => {
                setColores(colores.filter((_, i) => i !== posicion));
              }}
            >
              {textos.quitarColor}
            </Button>
          </div>
        ))}
        {colores.length >= maximoDeColores ? null : (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full sm:w-auto sm:justify-self-start"
            onClick={() => {
              setColores([...colores, { nombre: "", hex: colorInicial }]);
            }}
          >
            {textos.agregarColor}
          </Button>
        )}
      </fieldset>

      <fieldset className="grid gap-3 border-t border-border pt-5">
        <legend className="mb-1 text-sm font-semibold">{textos.especificaciones}</legend>
        <p className={ayudaBase}>{textos.ayudaDeLasEspecificaciones}</p>
        {especificaciones.map((fila, posicion) => (
          <div key={posicion} className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto]">
            <input
              aria-label={textos.etiquetaDeLaEspecificacion}
              placeholder={textos.etiquetaDeLaEspecificacion}
              value={fila.etiqueta}
              maxLength={40}
              onChange={(e) => {
                setEspecificaciones(especificaciones.map((otra, i) => (i === posicion ? { ...otra, etiqueta: e.target.value } : otra)));
              }}
              className={campoBase}
            />
            <input
              aria-label={textos.valorDeLaEspecificacion}
              placeholder={textos.valorDeLaEspecificacion}
              value={fila.valor}
              maxLength={80}
              onChange={(e) => {
                setEspecificaciones(especificaciones.map((otra, i) => (i === posicion ? { ...otra, valor: e.target.value } : otra)));
              }}
              className={campoBase}
            />
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => {
                setEspecificaciones(especificaciones.filter((_, i) => i !== posicion));
              }}
            >
              {textos.quitarEspecificacion}
            </Button>
          </div>
        ))}
        {especificaciones.length >= maximoDeEspecificaciones ? null : (
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full sm:w-auto sm:justify-self-start"
            onClick={() => {
              setEspecificaciones([...especificaciones, { etiqueta: "", valor: "" }]);
            }}
          >
            {textos.agregarEspecificacion}
          </Button>
        )}
      </fieldset>

      <label className="flex min-h-11 items-start gap-3 border-t border-border pt-5 text-sm font-semibold">
        <input type="checkbox" checked={activo} onChange={(e) => {
            setActivo(e.target.checked);
          }} className="mt-0.5 size-5 accent-primary" />
        <span className="flex flex-col gap-1">
          {textos.estado}
          <span className={ayudaBase}>{textos.ayudaDelEstado}</span>
        </span>
      </label>

      <div aria-live="polite">
        {error === null ? null : (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {aviso === null ? null : <p className="rounded-xl bg-muted px-4 py-3 text-sm">{aviso}</p>}
      </div>

      <Button type="submit" size="lg" disabled={enCurso} className="w-full sm:w-auto sm:justify-self-start">
        {enCurso ? textos.guardando : textos.guardar}
      </Button>
    </form>
  );
}
