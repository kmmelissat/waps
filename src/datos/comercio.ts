import { z } from "zod";
import { esquemaReservas, horasParaPagarPorDefecto } from "@/config/esquema-comercio";
import type { Ejecutor } from "./cliente";
import { comercio } from "./esquema";

const esquemaDeLoGuardado = z.object({ reservas: esquemaReservas }).loose();

/** Configuración · Leer cuántas horas tiene un cliente para pagar antes de que venza su reserva */
export async function horasParaPagarDelComercio(ejecutor: Ejecutor): Promise<number> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    return horasParaPagarPorDefecto;
  }
  return esquemaDeLoGuardado.parse(fila.configuracion).reservas.horasParaPagar;
}
