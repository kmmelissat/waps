import { motivoDeRechazoDeBase } from "@/dominio/proteccion-base";

export function exigirBaseLocal(urlBase: string): void {
  const motivo = motivoDeRechazoDeBase(urlBase);
  if (motivo !== null) {
    throw new Error(`Operación rechazada: ${motivo}. Esta acción borra o cambia datos y solo corre en bases locales _dev o _test.`);
  }
}
