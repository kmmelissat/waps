"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type SyntheticEvent } from "react";
import { largoMinimoDeClave, textosDeCuenta as textos } from "@/config/textos-de-cuenta";
import { roles, type Rol } from "@/dominio/tipos";
import { cambiarActivoDeUsuario, crearUsuario } from "@/servidor/acciones/usuarios";
import { Button } from "../_componentes/ui/button";
import { Tarjeta } from "../_componentes/panel/piezas";

const campo = "h-12 rounded-xl border border-border bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

interface UsuarioListado {
  readonly id: string;
  readonly nombre: string;
  readonly correo: string;
  readonly rol: Rol;
  readonly activo: boolean;
  readonly sucursales: readonly { readonly id: string; readonly nombre: string }[];
}

interface Aviso {
  readonly texto: string;
  readonly error: boolean;
}

export function AdministrarUsuarios({
  usuarios,
  sucursales,
  yoId,
}: {
  readonly usuarios: readonly UsuarioListado[];
  readonly sucursales: readonly { readonly id: string; readonly nombre: string }[];
  readonly yoId: string;
}) {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const [rol, setRol] = useState<string>("sucursal");
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [enCurso, iniciar] = useTransition();
  const [cambiando, iniciarCambio] = useTransition();
  const [avisoDeLista, setAvisoDeLista] = useState<string | null>(null);

  function crear(evento: SyntheticEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    setAviso(null);
    iniciar(async () => {
      const resultado = await crearUsuario({
        nombre: datos.get("nombre"),
        correo: datos.get("correo"),
        rol: datos.get("rol"),
        clave: datos.get("clave"),
        sucursalesIds: datos.getAll("sucursalesIds"),
      });
      if (resultado.ok) {
        formulario.current?.reset();
        setRol("sucursal");
        setAviso({ texto: textos.creado, error: false });
        router.refresh();
      } else {
        setAviso({ texto: textos.motivos[resultado.detalle ?? ""] ?? textos.fallo, error: true });
      }
    });
  }

  function cambiarActivo(usuarioId: string, activo: boolean) {
    setAvisoDeLista(null);
    iniciarCambio(async () => {
      const resultado = await cambiarActivoDeUsuario({ usuarioId, activo });
      if (!resultado.ok) {
        setAvisoDeLista(textos.motivos[resultado.detalle ?? ""] ?? textos.fallo);
      }
      router.refresh();
    });
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <section aria-labelledby="titulo-usuarios">
        <h2 id="titulo-usuarios" className="text-xl font-bold tracking-tight">
          {textos.usuariosTitulo} <span className="text-muted-foreground tabular-nums">({usuarios.length})</span>
        </h2>
        <p role="alert" className="mt-2 min-h-5 text-sm font-medium text-destructive">
          {avisoDeLista}
        </p>
        {usuarios.length === 0 ? (
          <Tarjeta className="mt-2">
            <p className="text-muted-foreground">{textos.usuariosVacio}</p>
          </Tarjeta>
        ) : (
          <ul aria-label={textos.usuariosTitulo} className="mt-2 grid gap-3">
            {usuarios.map((persona) => (
              <li key={persona.id}>
                <Tarjeta className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="truncate font-semibold">
                      {persona.nombre} {persona.id === yoId ? <span className="font-normal text-muted-foreground">{textos.yo}</span> : null}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">{persona.correo}</p>
                    <p className="mt-1 text-sm">
                      <b className="font-semibold">{textos.etiquetasDeRol[persona.rol] ?? persona.rol}</b>
                      <span className="text-muted-foreground">
                        {" · "}
                        {persona.rol === "dueno" ? textos.todasLasSucursales : persona.sucursales.map((s) => s.nombre).join(", ")}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-semibold ${persona.activo ? "text-foreground" : "text-muted-foreground"}`}>
                      {persona.activo ? textos.activo : textos.desactivado}
                    </span>
                    {persona.id === yoId ? null : (
                      <Button
                        variant={persona.activo ? "outline" : "secondary"}
                        disabled={cambiando}
                        aria-label={`${persona.activo ? textos.desactivar : textos.reactivar} a ${persona.nombre}`}
                        onClick={() => {
                          cambiarActivo(persona.id, !persona.activo);
                        }}
                      >
                        {persona.activo ? textos.desactivar : textos.reactivar}
                      </Button>
                    )}
                  </div>
                </Tarjeta>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titulo-crear">
        <Tarjeta>
          <h2 id="titulo-crear" className="text-xl font-bold tracking-tight">
            {textos.crearTitulo}
          </h2>
          <form ref={formulario} onSubmit={crear} aria-label={textos.crearTitulo} className="mt-4 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {textos.nombre}
              <input name="nombre" required maxLength={120} autoComplete="off" className={campo} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {textos.correo}
              <input name="correo" type="email" required maxLength={200} autoComplete="off" className={campo} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {textos.rol}
              <select name="rol" value={rol} onChange={(evento) => {
                  setRol(evento.target.value);
                }} className={campo}>
                {roles.map((clave) => (
                  <option key={clave} value={clave}>
                    {textos.etiquetasDeRol[clave] ?? clave}
                  </option>
                ))}
              </select>
            </label>
            {rol === "dueno" ? (
              <p className="text-sm text-muted-foreground">{textos.sucursalesDelDueno}</p>
            ) : (
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 text-sm font-semibold">{textos.sucursales}</legend>
                {sucursales.map((sucursal) => (
                  <label key={sucursal.id} className="flex min-h-11 items-center gap-3 text-base">
                    <input type="checkbox" name="sucursalesIds" value={sucursal.id} className="size-5 accent-primary" />
                    {sucursal.nombre}
                  </label>
                ))}
              </fieldset>
            )}
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {textos.claveInicial}
              <input name="clave" type="password" required minLength={largoMinimoDeClave} maxLength={72} autoComplete="new-password" className={campo} />
              <span className="text-xs font-normal text-muted-foreground">{textos.claveAyuda}</span>
            </label>
            <p role={aviso?.error === true ? "alert" : "status"} className={`min-h-5 text-sm ${aviso?.error === true ? "font-medium text-destructive" : "text-muted-foreground"}`}>
              {aviso?.texto}
            </p>
            <Button type="submit" size="lg" disabled={enCurso}>
              {enCurso ? textos.creando : textos.crear}
            </Button>
          </form>
        </Tarjeta>
      </section>
    </div>
  );
}
