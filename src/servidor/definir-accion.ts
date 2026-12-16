import "server-only";
import type { z } from "zod";
import { baseDeDatos, type BaseDeDatos } from "@/datos/cliente";
import { puedeOperarEnSucursal } from "@/dominio/permisos";
import { roles as todosLosRoles, type Rol } from "@/dominio/tipos";
import type { SesionUsuario } from "./auth";
import { sesionActual } from "./sesion";

export type ResultadoDeAccion<Datos> =
  | { readonly ok: true; readonly datos: Datos }
  | { readonly ok: false; readonly error: "sin_sesion" | "no_autorizado" | "entrada_invalida" | "rechazado"; readonly detalle?: string };

interface ContextoDeAccion<Entrada> {
  readonly usuario: SesionUsuario;
  readonly entrada: Entrada;
  readonly db: BaseDeDatos;
}

interface ContextoPublico<Entrada> {
  readonly entrada: Entrada;
  readonly db: BaseDeDatos;
}

function leerEntrada(cruda: unknown): unknown {
  return cruda instanceof FormData ? Object.fromEntries(cruda.entries()) : cruda;
}

export type AlcanceDeSucursal<Entrada> =
  | "no_aplica"
  | "filtra_por_usuario"
  | ((entrada: Entrada) => readonly string[]);

function sucursalesNoPermitidas<Entrada>(alcance: AlcanceDeSucursal<Entrada>, usuario: SesionUsuario, entrada: Entrada): boolean {
  if (typeof alcance !== "function") {
    return false;
  }
  return alcance(entrada).some((sucursalId) => !puedeOperarEnSucursal(usuario, sucursalId));
}

export function definirAccion<Esquema extends z.ZodType, Datos>(definicion: {
  readonly roles: readonly Rol[];
  readonly sucursales: AlcanceDeSucursal<z.infer<Esquema>>;
  readonly entrada: Esquema;
  readonly ejecutar: (contexto: ContextoDeAccion<z.infer<Esquema>>) => Promise<ResultadoDeAccion<Datos>>;
}) {
  return async (entradaCruda: unknown): Promise<ResultadoDeAccion<Datos>> => {
    const usuario = await sesionActual();
    if (usuario === null) {
      return { ok: false, error: "sin_sesion" };
    }
    if (!definicion.roles.includes(usuario.rol)) {
      return { ok: false, error: "no_autorizado" };
    }
    const entrada = definicion.entrada.safeParse(leerEntrada(entradaCruda));
    if (!entrada.success) {
      return { ok: false, error: "entrada_invalida", detalle: entrada.error.issues.map((i) => i.message).join("; ") };
    }
    if (sucursalesNoPermitidas(definicion.sucursales, usuario, entrada.data)) {
      return { ok: false, error: "no_autorizado" };
    }
    return definicion.ejecutar({ usuario, entrada: entrada.data, db: baseDeDatos() });
  };
}

export function definirAccionPublica<Esquema extends z.ZodType, Datos>(definicion: {
  readonly entrada: Esquema;
  readonly ejecutar: (contexto: ContextoPublico<z.infer<Esquema>>) => Promise<ResultadoDeAccion<Datos>>;
}) {
  return async (entradaCruda: unknown): Promise<ResultadoDeAccion<Datos>> => {
    const entrada = definicion.entrada.safeParse(leerEntrada(entradaCruda));
    if (!entrada.success) {
      return { ok: false, error: "entrada_invalida", detalle: entrada.error.issues.map((i) => i.message).join("; ") };
    }
    return definicion.ejecutar({ entrada: entrada.data, db: baseDeDatos() });
  };
}

export const todosLosRolesDelComercio: readonly Rol[] = todosLosRoles;
