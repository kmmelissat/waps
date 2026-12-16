import { z } from "zod";

const esquemaEntorno = z.object({
  DATABASE_URL: z.string().default("postgres://comercio:comercio@localhost:5433/comercio_dev"),
  AUTH_SECRET: z.string().default("secreto-solo-para-desarrollo-local-no-usar-en-produccion"),
  ANTHROPIC_API_KEY: z.string().optional(),
});

export type Entorno = z.infer<typeof esquemaEntorno>;

export function leerEntorno(): Entorno {
  return esquemaEntorno.parse(process.env);
}
