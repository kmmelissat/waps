"use server";
import { z } from "zod";
import { ajustarPorCantidad } from "@/datos/inventario/ajustar";
import { consultarExistencias } from "@/datos/inventario/consultas";
import { trasladarPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva } from "@/dominio/dinero";
import { definirAccion } from "../definir-accion";

const entradaDeAjuste = z.object({
  productoId: z.uuid(),
  sucursalId: z.uuid(),
  cantidadNueva: z.coerce.number().int().min(0),
  motivo: z.string().trim().min(1, "Falta el motivo").max(200),
});

const entradaDeTraslado = z.object({
  productoId: z.uuid(),
  origenId: z.uuid(),
  destinoId: z.uuid(),
  cantidad: z.coerce.number().int().min(1),
});

/** Inventario · Ajustar la existencia de un producto en una sucursal con su motivo */
export const ajustarExistencia = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: (entrada) => [entrada.sucursalId],
  entrada: entradaDeAjuste,
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await ajustarPorCantidad(db, { ...entrada, usuarioId: usuario.id });
    return resultado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Inventario · Trasladar existencias de una sucursal propia a otra */
export const trasladarExistencia = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: (entrada) => [entrada.origenId],
  entrada: entradaDeTraslado,
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await trasladarPorCantidad(db, { ...entrada, cantidad: cantidadPositiva(entrada.cantidad), usuarioId: usuario.id });
    return resultado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Inventario · Ver las existencias de las sucursales a las que tengo acceso */
export const consultarExistenciasPermitidas = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    return { ok: true, datos: await consultarExistencias(db, alcance, new Date()) };
  },
});
