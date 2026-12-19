import { crearLimitador } from "@/dominio/limite-de-intentos";

const ventanaMs = 600_000;

const limitadores = {
  crear: crearLimitador({ maximo: 20, ventanaMs }),
  operar: crearLimitador({ maximo: 30, ventanaMs }),
  leer: crearLimitador({ maximo: 200, ventanaMs }),
  buscar: crearLimitador({ maximo: 10, ventanaMs }),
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

export function reiniciarLimites(): void {
  for (const limitador of Object.values(limitadores)) {
    limitador.reiniciar();
  }
}
