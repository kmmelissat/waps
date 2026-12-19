import { crearLimitador, cupoDeLecturas } from "@/dominio/limite-de-intentos";
import { intervaloDeActualizacionMs, lecturasExtraPorVentana, pestanasPorClienteEsperadas, ventanaDeLimitesMs } from "@/config/tienda";

const ventanaMs = ventanaDeLimitesMs;
export const maximoDeLecturas = cupoDeLecturas({
  ventanaMs,
  intervaloMs: intervaloDeActualizacionMs,
  pestanas: pestanasPorClienteEsperadas,
  margen: lecturasExtraPorVentana,
});

const limitadores = {
  crear: crearLimitador({ maximo: 20, ventanaMs }),
  operar: crearLimitador({ maximo: 30, ventanaMs }),
  leer: crearLimitador({ maximo: maximoDeLecturas, ventanaMs }),
  buscar: crearLimitador({ maximo: 30, ventanaMs }),
  buscarPorCodigo: crearLimitador({ maximo: 10, ventanaMs }),
};

async function claveDelCliente(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    const cabeceras = await headers();
    const reenviado = cabeceras.get("x-forwarded-for")?.split(",")[0]?.trim();
    return reenviado !== undefined && reenviado !== "" ? reenviado : (cabeceras.get("x-real-ip") ?? "local");
  } catch {
    return "local";
  }
}

export type TipoDeLimite = keyof typeof limitadores;

export async function dentroDelLimite(tipo: TipoDeLimite): Promise<boolean> {
  return limitadores[tipo].intentar(await claveDelCliente(), Date.now());
}

export function dentroDelLimiteDe(tipo: TipoDeLimite, clave: string): boolean {
  return limitadores[tipo].intentar(clave, Date.now());
}

export function reiniciarLimites(): void {
  for (const limitador of Object.values(limitadores)) {
    limitador.reiniciar();
  }
}
