"use server";
import { z } from "zod";
import { consultarExistencias } from "@/datos/inventario/consultas";
import { definirAccion } from "../definir-accion";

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
