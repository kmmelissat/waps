import type { resumenDelPanel } from "@/servidor/acciones/panel";

type Resultado = Awaited<ReturnType<typeof resumenDelPanel>>;

export type DatosDelResumen = Extract<Resultado, { ok: true }>["datos"];
