import { z } from "zod";

const usdPorMillon = z.number().nonnegative();

const esquemaPrecioDeModelo = z.object({
  entrada: usdPorMillon,
  entradaEnCache: usdPorMillon,
  escrituraEnCache: usdPorMillon.optional(),
  salida: usdPorMillon,
});

export type PrecioDeModelo = z.infer<typeof esquemaPrecioDeModelo>;

const porDefecto = {
  precios: {},
  maximoDeLlamadasAlModelo: 8,
  maximoDeLlamadasAHerramientas: 20,
  maximoDeTokensDeSalida: 4000,
  maximoDeCaracteresPorHerramienta: 8000,
  maximoDeCaracteresDeRespuesta: 16000,
  plazoTotalEnMilisegundos: 120000,
  gastoDiarioEnCentavos: 100,
  gastoDiarioDeChatPorUsuarioEnCentavos: 25,
};

export const esquemaAgente = z
  .object({
    modelo: z.string().min(1).optional(),
    precios: z.record(z.string().min(1), esquemaPrecioDeModelo).default(porDefecto.precios),
    maximoDeLlamadasAlModelo: z.number().int().positive().default(porDefecto.maximoDeLlamadasAlModelo),
    maximoDeLlamadasAHerramientas: z.number().int().nonnegative().default(porDefecto.maximoDeLlamadasAHerramientas),
    maximoDeTokensDeSalida: z.number().int().positive().default(porDefecto.maximoDeTokensDeSalida),
    maximoDeCaracteresPorHerramienta: z.number().int().positive().default(porDefecto.maximoDeCaracteresPorHerramienta),
    maximoDeCaracteresDeRespuesta: z.number().int().positive().default(porDefecto.maximoDeCaracteresDeRespuesta),
    plazoTotalEnMilisegundos: z.number().int().nonnegative().default(porDefecto.plazoTotalEnMilisegundos),
    gastoDiarioEnCentavos: z.number().int().nonnegative().default(porDefecto.gastoDiarioEnCentavos),
    gastoDiarioDeChatPorUsuarioEnCentavos: z.number().int().nonnegative().default(porDefecto.gastoDiarioDeChatPorUsuarioEnCentavos),
  })
  .default({ ...porDefecto });

export type ConfiguracionDelAgente = z.infer<typeof esquemaAgente>;

export const revisionDelAgente = {
  presupuestoDeComprasEnCentavos: 500_000,
  horasDeAvisoAntesDeVencer: 2,
  horasPagadoSinPreparar: 24,
  horasEntregaSinAsignar: 12,
} as const;
