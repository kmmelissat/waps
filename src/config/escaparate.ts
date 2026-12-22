import { z } from "zod";

const texto = z.string().min(1);

const esquemaPromocion = z.object({
  etiqueta: texto.optional(),
  titulo: texto,
  texto,
  vigenciaHasta: z.iso.date().optional(),
  imagen: z
    .string()
    .regex(/^\/promociones\/[\w-]+(\.[\w-]+)*\.(png|jpe?g|webp|avif)$/i)
    .optional(),
  enlace: z
    .string()
    .regex(/^\/tienda(\/[\w\-./?=&%]*)?$/)
    .refine((ruta) => !ruta.includes(".."))
    .optional(),
});

const esquemaBeneficio = z.object({ titulo: texto, texto });

const esquemaCriterio = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("recientes") }),
  z.object({ tipo: z.literal("categoria"), codigo: z.string().regex(/^[a-z][a-z0-9_]*$/) }),
  z.object({ tipo: z.literal("precioHasta"), centavos: z.number().int().positive() }),
  z.object({ tipo: z.literal("modelos"), texto: z.string().trim().min(1).max(40) }),
  z.object({ tipo: z.literal("condicion"), condicion: z.enum(["nuevo", "usado"]) }),
]);

const esquemaColeccion = z.object({
  codigo: z.string().regex(/^[a-z][a-z0-9-]*$/),
  titulo: texto,
  pie: texto.optional(),
  lugar: z.enum(["especial", "estante"]),
  criterio: esquemaCriterio,
});

export type CriterioDeColeccion = z.infer<typeof esquemaCriterio>;
export type ColeccionDelEscaparate = z.infer<typeof esquemaColeccion>;

export const escaparateVacio = () => ({ promociones: [], beneficios: [], redes: [], busquedasSugeridas: [], colecciones: [], ofertas: [], marcas: {} });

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
    credito: z.object({ desdeCentavos: z.number().int().positive(), cuotas: z.number().int().min(2).max(60) }).optional(),
    marcas: z.record(texto, z.array(texto)).default({}),
    ofertas: z.array(z.object({ sku: texto, precioCentavos: z.number().int().positive() })).max(200).default([]),
    colecciones: z
      .array(esquemaColeccion)
      .max(12)
      .default([])
      .refine((lista) => new Set(lista.map((coleccion) => coleccion.codigo)).size === lista.length),
  })
  .default(escaparateVacio);

export type EscaparateDelComercio = z.infer<typeof esquemaEscaparate>;
