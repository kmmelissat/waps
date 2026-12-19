"use client";
import { useSyncExternalStore } from "react";
import { z } from "zod";

export const claveDelUltimoPedido = "ultimo-pedido-de-la-tienda";

const esquemaDelUltimoPedido = z.object({ codigo: z.string().min(3).max(40), token: z.string().min(20).max(100) });

export type UltimoPedido = z.infer<typeof esquemaDelUltimoPedido>;

const oyentes = new Set<() => void>();

function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar);
  window.addEventListener("storage", avisar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", avisar);
  };
}

function textoGuardado(): string | null {
  return window.localStorage.getItem(claveDelUltimoPedido);
}

export function guardarUltimoPedido(pedido: UltimoPedido): void {
  window.localStorage.setItem(claveDelUltimoPedido, JSON.stringify(pedido));
  for (const avisar of oyentes) {
    avisar();
  }
}

export function leerUltimoPedido(texto: string | null): UltimoPedido | null {
  if (texto === null) {
    return null;
  }
  try {
    const leido = esquemaDelUltimoPedido.safeParse(JSON.parse(texto));
    return leido.success ? leido.data : null;
  } catch {
    return null;
  }
}

export function useTextoDelUltimoPedido(): string | null {
  return useSyncExternalStore(suscribir, textoGuardado, () => null);
}
