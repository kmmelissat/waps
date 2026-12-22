import { crearLimitador, cupoDeLecturas } from "@/dominio/limite-de-intentos";
import { leerEntorno } from "@/config/entorno";
import { ipDelCliente } from "./ip-del-cliente";
import { intervaloDeActualizacionMs, lecturasExtraPorVentana, pestanasPorClienteEsperadas, ventanaDeLimitesMs } from "@/config/tienda";

const ventanaMs = ventanaDeLimitesMs;
export const maximoDeLecturas = cupoDeLecturas({
  ventanaMs,
  intervaloMs: intervaloDeActualizacionMs,
  pestanas: pestanasPorClienteEsperadas,
  margen: lecturasExtraPorVentana,
});

export const topesDeFrecuenciaDelAgente = { preguntas: 20, revisiones: 5 } as const;

const limitadores = {
  preguntarAlAgente: crearLimitador({ maximo: topesDeFrecuenciaDelAgente.preguntas, ventanaMs }),
  revisarAhora: crearLimitador({ maximo: topesDeFrecuenciaDelAgente.revisiones, ventanaMs }),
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
    return ipDelCliente(cabeceras, leerEntorno().CABECERA_DE_IP_DE_CONFIANZA);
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
