"use server";
import { z } from "zod";
import { tiposDeHistorial } from "@/config/textos-del-historial";
import { consultarHistorial } from "@/datos/historial/consultar";
import { listarSucursales } from "@/datos/sucursales";
import { listarUsuariosConAcceso } from "@/datos/usuarios";
import { definirAccion } from "../definir-accion";

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();

const limiteDeHistorial = 50;

/** Historial · Ver movimientos, cambios de estado y decisiones del agente con filtros (solo dueño) */
export const historialDelPanel = definirAccion({
  roles: ["dueno"],
  sucursales: (entrada) => (entrada.sucursalId === undefined ? [] : [entrada.sucursalId]),
  entrada: z.object({
    desde: fecha,
    hasta: fecha,
    sucursalId: z.string().min(1).optional(),
    usuarioId: z.string().min(1).optional(),
    tipo: z.enum(tiposDeHistorial).optional(),
    antesDe: z.iso.datetime().optional(),
  }),
  async ejecutar({ db, entrada }) {
    const [pagina, sucursales, usuarios] = await Promise.all([
      consultarHistorial(db, {
        desde: entrada.desde === undefined ? undefined : new Date(`${entrada.desde}T00:00:00.000Z`),
        hasta: entrada.hasta === undefined ? undefined : new Date(`${entrada.hasta}T23:59:59.999Z`),
        sucursalId: entrada.sucursalId,
        usuarioId: entrada.usuarioId,
        tipo: entrada.tipo,
        antesDe: entrada.antesDe,
        limite: limiteDeHistorial,
      }),
      listarSucursales(db, "todas"),
      listarUsuariosConAcceso(db),
    ]);
    return {
      ok: true,
      datos: {
        filas: pagina.filas.map((fila) => ({ ...fila, creadoEn: fila.creadoEn.toISOString() })),
        siguiente: pagina.siguiente,
        sucursales: sucursales.map((s) => ({ id: s.id, nombre: s.nombre })),
        usuarios: usuarios.map((u) => ({ id: u.id, nombre: u.nombre })),
      },
    };
  },
});
