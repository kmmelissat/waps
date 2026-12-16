import { motivoDeRechazoDeBase } from "@/dominio/proteccion-base";
import { crearConexion, type BaseDeDatos } from "./cliente";

declare const marcaDeBaseLocal: unique symbol;

export type BaseLocal = BaseDeDatos & { readonly [marcaDeBaseLocal]: true };

export function exigirBaseLocal(urlBase: string): void {
  const motivo = motivoDeRechazoDeBase(urlBase);
  if (motivo !== null) {
    throw new Error(`Operación rechazada: ${motivo}. Esta acción borra o cambia datos y solo corre en bases locales _dev o _test.`);
  }
}

export function conectarBaseLocal(urlBase: string, maximoDeConexiones = 10) {
  exigirBaseLocal(urlBase);
  const { sql, db } = crearConexion(urlBase, maximoDeConexiones);
  return { sql, db: db as BaseLocal };
}
