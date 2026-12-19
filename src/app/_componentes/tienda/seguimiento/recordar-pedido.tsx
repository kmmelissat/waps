"use client";
import { useEffect } from "react";
import { guardarUltimoPedido } from "./ultimo-pedido";

export function RecordarPedido({ codigo, token }: { readonly codigo: string; readonly token: string }) {
  useEffect(() => {
    guardarUltimoPedido({ codigo, token });
  }, [codigo, token]);

  return null;
}
