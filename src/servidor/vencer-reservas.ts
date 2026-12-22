import { createHash, timingSafeEqual } from "node:crypto";
import { leerEntorno } from "@/config/entorno";
import { baseDeDatos, type Ejecutor } from "@/datos/cliente";
import { vencerPedidosSegunPlazoDelComercio } from "@/datos/pedidos/vencer-sin-pagar";

export interface OpcionesDeVencimientoProgramado {
  readonly secreto: string | undefined;
  readonly autorizacion: string | null;
  readonly ahora: () => Date;
  readonly limiteMs: number;
  readonly registrar: (mensaje: string) => void;
}

export type ResultadoDeVencimientoProgramado =
  | { readonly estado: "rechazado" }
  | { readonly estado: "agotado" }
  | { readonly estado: "ok"; readonly vencidos: number };

function huella(texto: string): Buffer {
  return createHash("sha256").update(texto).digest();
}

function autorizado(secreto: string | undefined, autorizacion: string | null): boolean {
  if (secreto === undefined || secreto === "" || autorizacion === null) {
    return false;
  }
  return timingSafeEqual(huella(autorizacion), huella(`Bearer ${secreto}`));
}

/** Pedidos · Vencer las reservas sin pagar desde una tarea programada con secreto y límite de duración */
export async function ejecutarVencimientoProgramado(
  ejecutor: Ejecutor,
  opciones: OpcionesDeVencimientoProgramado,
): Promise<ResultadoDeVencimientoProgramado> {
  if (!autorizado(opciones.secreto, opciones.autorizacion)) {
    opciones.registrar("vencimiento programado rechazado");
    return { estado: "rechazado" };
  }
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const agotado = new Promise<"agotado">((resolver) => {
    temporizador = setTimeout(() => {
      resolver("agotado");
    }, opciones.limiteMs);
  });
  try {
    const trabajo = vencerPedidosSegunPlazoDelComercio(ejecutor, opciones.ahora());
    const resultado = await Promise.race([trabajo, agotado]);
    if (resultado === "agotado") {
      trabajo.catch(() => undefined);
      opciones.registrar(`vencimiento programado agotó el límite de ${opciones.limiteMs} ms`);
      return { estado: "agotado" };
    }
    opciones.registrar(`vencimiento programado venció ${resultado} pedidos`);
    return { estado: "ok", vencidos: resultado };
  } finally {
    clearTimeout(temporizador);
  }
}

const limiteDeDuracionMs = 25_000;

/** Pedidos · Atender la llamada de la tarea programada que vence las reservas sin pagar */
export async function atenderVencimientoProgramado(autorizacion: string | null): Promise<ResultadoDeVencimientoProgramado> {
  return ejecutarVencimientoProgramado(baseDeDatos(), {
    secreto: leerEntorno().CRON_SECRET,
    autorizacion,
    ahora: () => new Date(),
    limiteMs: limiteDeDuracionMs,
    registrar: (mensaje) => {
      process.stdout.write(`${mensaje}\n`);
    },
  });
}
