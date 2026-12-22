"use server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { largoMinimoDeClave } from "@/config/textos-de-cuenta";
import { cambiarActivoDeUsuarioConAcceso, crearUsuarioConAcceso, guardarClaveCifrada, leerClaveCifrada, listarUsuariosConAcceso } from "@/datos/usuarios";
import { listarSucursales } from "@/datos/sucursales";
import { roles } from "@/dominio/tipos";
import { definirAccion, todosLosRolesDelComercio } from "../definir-accion";

const costoDeCifrado = 10;
const clave = z.string().min(largoMinimoDeClave).max(72);

/** Usuarios · Ver quién tiene acceso, con rol y sucursales (solo dueño) */
export const listarUsuarios = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ db, usuario }) {
    const [usuarios, sucursales] = await Promise.all([listarUsuariosConAcceso(db), listarSucursales(db, "todas")]);
    return { ok: true, datos: { usuarios, sucursales, yoId: usuario.id } };
  },
});

/** Usuarios · Crear un usuario con su rol, sucursales y contraseña inicial (solo dueño) */
export const crearUsuario = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({
    nombre: z.string().trim().min(1).max(120),
    correo: z.string().trim().toLowerCase().pipe(z.email().max(200)),
    rol: z.enum(roles),
    clave,
    sucursalesIds: z.array(z.uuid()).max(100).default([]),
  }),
  async ejecutar({ db, entrada }) {
    const claveHash = await bcrypt.hash(entrada.clave, costoDeCifrado);
    const creado = await crearUsuarioConAcceso(db, { ...entrada, claveHash });
    return creado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: creado.motivo };
  },
});

/** Usuarios · Desactivar o reactivar a un usuario (solo dueño) */
export const cambiarActivoDeUsuario = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ usuarioId: z.uuid(), activo: z.boolean() }),
  async ejecutar({ db, entrada, usuario }) {
    if (!entrada.activo && entrada.usuarioId === usuario.id) {
      return { ok: false, error: "rechazado", detalle: "a_si_mismo" };
    }
    const cambiado = await cambiarActivoDeUsuarioConAcceso(db, entrada.usuarioId, entrada.activo);
    return cambiado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: cambiado.motivo };
  },
});

/** Usuarios · Cambiar mi propia contraseña con la actual */
export const cambiarMiClave = definirAccion({
  roles: todosLosRolesDelComercio,
  sucursales: "no_aplica",
  entrada: z.object({ claveActual: z.string().min(1).max(200), claveNueva: clave }),
  async ejecutar({ db, entrada, usuario }) {
    const guardada = await leerClaveCifrada(db, usuario.id);
    const coincide = guardada !== null && (await bcrypt.compare(entrada.claveActual, guardada));
    if (!coincide) {
      return { ok: false, error: "rechazado", detalle: "clave_actual_incorrecta" };
    }
    if (entrada.claveActual === entrada.claveNueva) {
      return { ok: false, error: "rechazado", detalle: "clave_igual" };
    }
    await guardarClaveCifrada(db, usuario.id, await bcrypt.hash(entrada.claveNueva, costoDeCifrado));
    return { ok: true, datos: null };
  },
});
