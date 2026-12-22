import { createHash, timingSafeEqual } from "node:crypto";
import { leerEntorno } from "@/config/entorno";
import { baseDeDatos, type Ejecutor } from "@/datos/cliente";
import { ajustesDelPanelDelComercio, configuracionDelComercio } from "@/datos/comercio";
import { leerEntradaDelAgente } from "./lectura";
import { crearClienteSegunEntorno } from "./modelo/openai";
import { ejecutarRevisionExclusiva, type OpcionesDeRevision, type ResultadoDeRevision } from "./revision";

export interface OpcionesDeRevisionProgramada {
  readonly secreto: string | undefined;
  readonly autorizacion: string | null;
  readonly limiteMs: number;
  readonly registrar: (mensaje: string) => void;
  readonly opcionesDeRevision: (ejecutor: Ejecutor) => Promise<OpcionesDeRevision>;
}

export type ResultadoDeRevisionProgramada =
  | { readonly estado: "rechazado" }
  | { readonly estado: "agotado" }
  | { readonly estado: "error" }
  | { readonly estado: "ocupada" }
  | { readonly estado: "ok"; readonly revision: Extract<ResultadoDeRevision, { estado: "ok" }> };

function huella(texto: string): Buffer {
  return createHash("sha256").update(texto).digest();
}

function autorizado(secreto: string | undefined, autorizacion: string | null): boolean {
  if (secreto === undefined || secreto === "" || autorizacion === null) {
    return false;
  }
  return timingSafeEqual(huella(autorizacion), huella(`Bearer ${secreto}`));
}

/** Agente · Correr la revisión diaria desde una tarea programada con secreto y límite de duración */
export async function ejecutarRevisionProgramada(
  ejecutor: Ejecutor,
  opciones: OpcionesDeRevisionProgramada,
): Promise<ResultadoDeRevisionProgramada> {
  if (!autorizado(opciones.secreto, opciones.autorizacion)) {
    opciones.registrar("revisión del agente rechazada");
    return { estado: "rechazado" };
  }
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const agotado = new Promise<"agotado">((resolver) => {
    temporizador = setTimeout(() => {
      resolver("agotado");
    }, opciones.limiteMs);
  });
  try {
    const trabajo = opciones.opcionesDeRevision(ejecutor).then((revision) => ejecutarRevisionExclusiva(ejecutor, revision));
    const resultado = await Promise.race([trabajo, agotado]);
    if (resultado === "agotado") {
      trabajo.catch(() => undefined);
      opciones.registrar(`revisión del agente agotó el límite de ${opciones.limiteMs} ms`);
      return { estado: "agotado" };
    }
    if (resultado.estado === "ocupada") {
      opciones.registrar("revisión del agente omitida: ya hay otra en curso");
      return { estado: "ocupada" };
    }
    if (resultado.estado === "error") {
      opciones.registrar("revisión del agente terminó con error");
      return { estado: "error" };
    }
    opciones.registrar(`revisión del agente guardó ${resultado.guardadas} propuestas`);
    return { estado: "ok", revision: resultado };
  } catch {
    opciones.registrar("revisión del agente falló antes de empezar");
    return { estado: "error" };
  } finally {
    clearTimeout(temporizador);
  }
}

const limiteDeDuracionMs = 55_000;

/** Agente · Atender la llamada de la tarea programada que corre la revisión diaria */
export async function atenderRevisionProgramada(autorizacion: string | null): Promise<ResultadoDeRevisionProgramada> {
  return ejecutarRevisionProgramada(baseDeDatos(), {
    secreto: leerEntorno().CRON_SECRET,
    autorizacion,
    limiteMs: limiteDeDuracionMs,
    registrar: (mensaje) => {
      process.stdout.write(`${mensaje}\n`);
    },
    opcionesDeRevision: async (ejecutor) => {
      const { agente } = await configuracionDelComercio(ejecutor);
      const { zonaHoraria } = await ajustesDelPanelDelComercio(ejecutor);
      return {
        agente,
        cliente: crearClienteSegunEntorno(leerEntorno(), agente),
        ahora: () => new Date(),
        zonaHoraria,
        leer: leerEntradaDelAgente,
      };
    },
  });
}
