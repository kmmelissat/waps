import { asc, inArray } from "drizzle-orm";
import type { Ejecutor } from "./cliente";
import { sucursal } from "./esquema";

export interface SucursalVisible {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
}

/** Sucursales · Ver las sucursales a las que tengo acceso */
export async function listarSucursales(ejecutor: Ejecutor, alcance: readonly string[] | "todas"): Promise<SucursalVisible[]> {
  if (alcance !== "todas" && alcance.length === 0) {
    return [];
  }
  return ejecutor
    .select({ id: sucursal.id, codigo: sucursal.codigo, nombre: sucursal.nombre })
    .from(sucursal)
    .where(alcance === "todas" ? undefined : inArray(sucursal.id, [...alcance]))
    .orderBy(asc(sucursal.nombre));
}
