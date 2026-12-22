import { z } from "zod";

const secretoDeDesarrollo = "secreto-solo-para-desarrollo-local-no-usar-en-produccion";
const largoMinimoDelSecreto = 32;

export interface Entorno {
  readonly DATABASE_URL: string;
  readonly AUTH_SECRET: string;
  readonly OPENAI_API_KEY?: string | undefined;
  readonly CRON_SECRET?: string | undefined;
  readonly AUTH_URL?: string | undefined;
  readonly CABECERA_DE_IP_DE_CONFIANZA?: string | undefined;
}

const esquemaDeDesarrollo = z.object({
  DATABASE_URL: z.string().default("postgres://comercio:comercio@localhost:5433/comercio_dev"),
  AUTH_SECRET: z.string().default(secretoDeDesarrollo),
  OPENAI_API_KEY: z.string().optional(),
  AUTH_URL: z.url().optional(),
  CRON_SECRET: z.string().optional(),
  CABECERA_DE_IP_DE_CONFIANZA: z.string().optional(),
});

const esquemaDeProduccion = z.object({
  DATABASE_URL: z.string().min(1, "falta definirla"),
  AUTH_SECRET: z
    .string()
    .min(largoMinimoDelSecreto, `debe tener al menos ${largoMinimoDelSecreto} caracteres`)
    .refine((valor) => valor !== secretoDeDesarrollo, "no puede ser el secreto de desarrollo"),
  OPENAI_API_KEY: z.string().optional(),
  AUTH_URL: z.url().optional(),
  CRON_SECRET: z.string().min(largoMinimoDelSecreto, `debe tener al menos ${largoMinimoDelSecreto} caracteres`).optional(),
  CABECERA_DE_IP_DE_CONFIANZA: z.string().optional(),
});

function esProduccionEnEjecucion(origen: Readonly<Record<string, string | undefined>>): boolean {
  return origen["NODE_ENV"] === "production" && origen["NEXT_PHASE"] !== "phase-production-build";
}

export function esEntornoDeDesarrollo(origen: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return origen["NODE_ENV"] !== "production";
}

export function leerEntorno(origen: Readonly<Record<string, string | undefined>> = process.env): Entorno {
  if (!esProduccionEnEjecucion(origen)) {
    return esquemaDeDesarrollo.parse(origen);
  }
  const resultado = esquemaDeProduccion.safeParse(origen);
  if (!resultado.success) {
    const problemas = resultado.error.issues.map((problema) => `${problema.path.join(".")}: ${problema.message}`);
    throw new Error(`Configuración de producción incompleta. ${problemas.join("; ")}`);
  }
  return resultado.data;
}
