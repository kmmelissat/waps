import { z } from "zod";
import { escaparateVacio, esquemaEscaparate, type EscaparateDelComercio } from "@/config/escaparate";
import type { Ejecutor } from "./cliente";
import { comercio } from "./esquema";

const esquemaDeLoGuardado = z.object({ escaparate: esquemaEscaparate }).loose();

/** Tienda · Leer los bloques de la portada (anuncio, promociones, beneficios, garantía, pagos y redes) */
export async function escaparateDelComercio(ejecutor: Ejecutor): Promise<EscaparateDelComercio> {
  const [fila] = await ejecutor.select({ configuracion: comercio.configuracion }).from(comercio).limit(1);
  const leido = fila === undefined ? undefined : esquemaDeLoGuardado.safeParse(fila.configuracion);
  return leido?.success === true ? leido.data.escaparate : escaparateVacio();
}
