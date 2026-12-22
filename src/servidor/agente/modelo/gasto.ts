import type { ConfiguracionDelAgente, PrecioDeModelo } from "@/config/agente";
import type { PeticionAlModelo, UsoDeTokens } from "./interfaz";

const microdolaresPorCentavo = 10_000;

/** Agente · Costo de una llamada en millonésimas de dólar según la tabla de precios */
export function costoEnMicrodolares(uso: UsoDeTokens, precio: PrecioDeModelo): number {
  const sinCache = Math.max(0, uso.entrada - uso.entradaEnCache - uso.escrituraEnCache);
  return Math.ceil(
    sinCache * precio.entrada +
      uso.entradaEnCache * precio.entradaEnCache +
      uso.escrituraEnCache * (precio.escrituraEnCache ?? precio.entrada) +
      uso.salida * precio.salida,
  );
}

/** Agente · Costo máximo posible de una petición antes de enviarla */
export function costoMaximoEnMicrodolares(peticion: PeticionAlModelo, precio: PrecioDeModelo): number {
  const cotaDeTokensDeEntrada = new TextEncoder().encode(JSON.stringify(peticion)).length;
  const precioDeEntrada = Math.max(precio.entrada, precio.escrituraEnCache ?? 0);
  return Math.ceil(cotaDeTokensDeEntrada * precioDeEntrada + peticion.maximoDeTokensDeSalida * precio.salida);
}

/** Agente · Convierte millonésimas de dólar a centavos, hacia arriba */
export function microdolaresACentavos(microdolares: number): number {
  return Math.ceil(microdolares / microdolaresPorCentavo);
}

/** Agente · Lo que queda por gastar hoy, en millonésimas de dólar */
export function saldoEnMicrodolares(
  agente: ConfiguracionDelAgente,
  gastos: { readonly gastadoHoy: number; readonly gastadoHoyEnChatPorElUsuario?: number },
): number {
  const delDia = agente.gastoDiarioEnCentavos * microdolaresPorCentavo - gastos.gastadoHoy;
  const delChat =
    gastos.gastadoHoyEnChatPorElUsuario === undefined
      ? delDia
      : agente.gastoDiarioDeChatPorUsuarioEnCentavos * microdolaresPorCentavo - gastos.gastadoHoyEnChatPorElUsuario;
  return Math.max(0, Math.min(delDia, delChat));
}
