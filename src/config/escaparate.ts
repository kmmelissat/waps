import { z } from "zod";

const texto = z.string().min(1);

const esquemaPromocion = z.object({
  etiqueta: texto.optional(),
  titulo: texto,
  texto,
  vigenciaHasta: z.iso.date().optional(),
});

const esquemaBeneficio = z.object({ titulo: texto, texto });

export const escaparateVacio = () => ({ promociones: [], beneficios: [], redes: [], busquedasSugeridas: [] });

export const esquemaEscaparate = z
  .object({
    anuncio: texto.optional(),
    promociones: z.array(esquemaPromocion).default([]),
    beneficios: z.array(esquemaBeneficio).default([]),
    garantia: z.object({ titulo: texto, texto, puntos: z.array(texto).default([]) }).optional(),
    pagos: z.object({ titulo: texto, formas: z.array(esquemaBeneficio).min(1), nota: texto.optional() }).optional(),
    redes: z.array(z.object({ etiqueta: texto, url: z.url({ protocol: /^https$/ }) })).default([]),
    aviso: texto.optional(),
    busquedasSugeridas: z.array(texto).max(6).default([]),
  })
  .default(escaparateVacio);

export type EscaparateDelComercio = z.infer<typeof esquemaEscaparate>;
