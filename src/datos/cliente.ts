import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { leerEntorno } from "@/config/entorno";
import * as esquema from "./esquema";

export function crearConexion(urlBase: string, maximoDeConexiones = 10) {
  const sql = postgres(urlBase, { max: maximoDeConexiones, onnotice: () => undefined, connection: { jit: "off" } });
  return { sql, db: drizzle(sql, { schema: esquema }) };
}

export type BaseDeDatos = ReturnType<typeof crearConexion>["db"];
export type Transaccion = Parameters<Parameters<BaseDeDatos["transaction"]>[0]>[0];
export type Ejecutor = BaseDeDatos | Transaccion;

const globalConConexion = globalThis as typeof globalThis & { __conexionComercio?: ReturnType<typeof crearConexion> };

export function baseDeDatos(): BaseDeDatos {
  globalConConexion.__conexionComercio ??= crearConexion(leerEntorno().DATABASE_URL);
  return globalConConexion.__conexionComercio.db;
}
