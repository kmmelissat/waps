import { z } from "zod";

const esquemaDeLaClaveGuardada = z.object({ firma: z.string(), clave: z.string().min(1) });

export function claveGuardadaParaLaFirma(texto: string | null, firma: string): string | null {
  if (texto === null) {
    return null;
  }
  try {
    const leido = esquemaDeLaClaveGuardada.safeParse(JSON.parse(texto));
    return leido.success && leido.data.firma === firma ? leido.data.clave : null;
  } catch {
    return null;
  }
}
