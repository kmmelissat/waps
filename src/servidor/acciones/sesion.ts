"use server";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "../auth";
import { definirAccion, definirAccionPublica, todosLosRolesDelComercio } from "../definir-accion";

/** Acceso · Iniciar sesión con correo y clave */
export const iniciarSesion = definirAccionPublica({
  entrada: z.object({ correo: z.string().min(1), clave: z.string().min(1) }),
  async ejecutar({ entrada }) {
    try {
      await signIn("credentials", { correo: entrada.correo, clave: entrada.clave, redirect: false });
      return { ok: true, datos: null };
    } catch (error) {
      if (error instanceof AuthError) {
        return { ok: false, error: "rechazado", detalle: "Correo o clave incorrectos" };
      }
      throw error;
    }
  },
});

/** Acceso · Cerrar sesión */
export const cerrarSesion = definirAccion({
  roles: todosLosRolesDelComercio,
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar() {
    await signOut({ redirect: false });
    return { ok: true, datos: null };
  },
});

/** Acceso · Saber quién soy y qué rol tengo */
export const quienSoy = definirAccion({
  roles: todosLosRolesDelComercio,
  sucursales: "no_aplica",
  entrada: z.object({}),
  ejecutar({ usuario }) {
    return Promise.resolve({ ok: true, datos: { nombre: usuario.nombre, rol: usuario.rol } });
  },
});
