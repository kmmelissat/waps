"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { textoDeRechazoDesconocido } from "@/config/rechazos";
import { textosDeProducto as textos, textosDeRechazoDeProducto } from "@/config/textos-de-producto";
import { asignarColorALaFoto, ponerFotoPrincipal, quitarFoto, subirFotoDeProducto } from "@/servidor/acciones/productos";
import { Button } from "../../_componentes/ui/button";

interface Props {
  readonly productoId: string;
  readonly colores: readonly { readonly nombre: string; readonly hex: string }[];
  readonly fotos: readonly { readonly id: string; readonly color: string | null }[];
  readonly fotoDeArchivo: string | null;
}

const selector = "h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function FotosDelProducto({ productoId, colores, fotos, fotoDeArchivo }: Props) {
  const router = useRouter();
  const [colorNuevo, setColorNuevo] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enCurso, iniciarTransicion] = useTransition();

  const terminar = (resultado: { readonly ok: boolean; readonly error?: string; readonly detalle?: string | undefined }) => {
    if (resultado.ok) {
      setArchivo(null);
      router.refresh();
      return;
    }
    setError(resultado.error === "rechazado" ? (textosDeRechazoDeProducto[resultado.detalle ?? ""] ?? textoDeRechazoDesconocido) : (resultado.detalle ?? textoDeRechazoDesconocido));
  };

  const subir = (evento: React.SyntheticEvent) => {
    evento.preventDefault();
    if (archivo === null) {
      setError(textos.elegirArchivo);
      return;
    }
    setError(null);
    iniciarTransicion(async () => {
      terminar(await subirFotoDeProducto({ productoId, archivo, ...(colorNuevo === "" ? {} : { color: colorNuevo }) }));
    });
  };

  const accion = (tarea: () => Promise<{ readonly ok: boolean; readonly error?: string; readonly detalle?: string | undefined }>) => {
    setError(null);
    iniciarTransicion(async () => {
      terminar(await tarea());
    });
  };

  return (
    <section aria-labelledby="fotos-titulo" className="mt-6 grid max-w-3xl gap-5 rounded-2xl bg-white p-5 sm:p-6">
      <div>
        <h2 id="fotos-titulo" className="text-sm font-semibold">
          {textos.fotos}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">{textos.ayudaDeLasFotos}</p>
      </div>

      {fotos.length === 0 && fotoDeArchivo !== null ? (
        <div className="flex items-center gap-4 rounded-2xl bg-muted/50 p-2.5">
          <span className="relative block size-24 shrink-0 overflow-hidden rounded-xl bg-white">
            <Image src={fotoDeArchivo} alt="Foto actual" fill sizes="96px" className="object-contain p-1" />
          </span>
          <p className="text-sm text-muted-foreground">{textos.fotoDeArchivo}</p>
        </div>
      ) : null}
      {fotos.length === 0 ? (
        fotoDeArchivo === null ? (
          <p className="text-sm text-muted-foreground">{textos.sinFotos}</p>
        ) : null
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {fotos.map((foto, posicion) => (
            <li key={foto.id} className="grid content-start gap-2 rounded-2xl bg-muted/50 p-2.5">
              <div className="relative aspect-square overflow-hidden rounded-xl bg-white">
                <Image src={`/api/fotos/${foto.id}`} alt={`Foto ${posicion + 1}`} fill unoptimized sizes="200px" className="object-contain p-2" />
                {posicion === 0 ? <span className="absolute top-2 left-2 rounded-full bg-black px-2 py-0.5 text-[11px] font-semibold text-white">Principal</span> : null}
              </div>
              {colores.length === 0 ? null : (
                <select
                  aria-label={textos.colorDeLaFoto}
                  value={foto.color ?? ""}
                  disabled={enCurso}
                  onChange={(e) => {
                    accion(() => asignarColorALaFoto({ productoId, fotoId: foto.id, color: e.target.value === "" ? null : e.target.value }));
                  }}
                  className={selector}
                >
                  <option value="">{textos.fotoGeneral}</option>
                  {colores.map((color) => (
                    <option key={color.nombre} value={color.nombre}>
                      {color.nombre}
                    </option>
                  ))}
                </select>
              )}
              <div className="flex gap-2">
                {posicion === 0 ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={enCurso}
                    className="min-h-11 flex-1"
                    onClick={() => {
                      accion(() => ponerFotoPrincipal({ productoId, fotoId: foto.id }));
                    }}
                  >
                    {textos.hacerPrincipal}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={enCurso}
                  className="min-h-11 flex-1"
                  onClick={() => {
                    accion(() => quitarFoto({ productoId, fotoId: foto.id }));
                  }}
                >
                  {textos.quitarFoto}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={subir} className="grid gap-3 border-t border-border pt-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {textos.subirFoto}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                setArchivo(e.target.files?.[0] ?? null);
              }}
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-normal"
            />
          </label>
          {colores.length === 0 ? null : (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {textos.colorDeLaFoto}
              <select
                value={colorNuevo}
                onChange={(e) => {
                  setColorNuevo(e.target.value);
                }}
                className={selector}
              >
                <option value="">{textos.fotoGeneral}</option>
                {colores.map((color) => (
                  <option key={color.nombre} value={color.nombre}>
                    {color.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <Button type="submit" size="lg" disabled={enCurso}>
          {enCurso ? textos.subiendo : textos.subirFoto}
        </Button>
      </form>

      <div aria-live="polite">
        {error === null ? null : (
          <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
