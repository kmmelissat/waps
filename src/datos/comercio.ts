import { z } from "zod";
import { esquemaMarca, esquemaReservas, horasParaPagarPorDefecto, marcaNeutra } from "@/config/esquema-comercio";
import type { Marca } from "@/dominio/marca";
import type { Ejecutor } from "./cliente";
import { comercio } from "./esquema";

const esquemaDeLoGuardado = z.object({ reservas: esquemaReservas }).loose();

const esquemaDeAjustes = z
  .object({
    zonaHoraria: z.string().min(1),
    marca: esquemaMarca,
    reorden: z.object({ reservaPorDefecto: z.number().int().nonnegative() }).loose(),
  })
  .loose();

export interface AjustesDelPanel {
  readonly marca: Marca;
  readonly zonaHoraria: string;
  readonly umbralPorAgotarse: number;
}

const ajustesPorDefecto: AjustesDelPanel = { marca: marcaNeutra, zonaHoraria: "America/El_Salvador", umbralPorAgotarse: 2 };

/** Configuración · Leer cuántas horas tiene un cliente para pagar antes de que venza su reserva */
export async function horasParaPagarDelComercio(ejecutor: Ejecutor): Promise<number> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    return horasParaPagarPorDefecto;
  }
  return esquemaDeLoGuardado.parse(fila.configuracion).reservas.horasParaPagar;
}

/** Configuración · Leer la marca, la zona horaria y el umbral de poco inventario del comercio */
export async function ajustesDelPanelDelComercio(ejecutor: Ejecutor): Promise<AjustesDelPanel> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  if (fila === undefined) {
    return ajustesPorDefecto;
  }
  const leido = esquemaDeAjustes.safeParse(fila.configuracion);
  if (!leido.success) {
    return ajustesPorDefecto;
  }
  return { marca: leido.data.marca, zonaHoraria: leido.data.zonaHoraria, umbralPorAgotarse: leido.data.reorden.reservaPorDefecto };
}
