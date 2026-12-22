"use client";

import { useEffect } from "react";
import { rutaDelServiceWorker } from "@/config/sin-conexion";

export function RegistroDelServiceWorker({ enDesarrollo }: { readonly enDesarrollo: boolean }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (enDesarrollo) {
      void navigator.serviceWorker.getRegistrations().then((registros) => Promise.all(registros.map((registro) => registro.unregister())));
      void caches.keys().then((nombres) => Promise.all(nombres.map((nombre) => caches.delete(nombre))));
      return;
    }
    navigator.serviceWorker.register(rutaDelServiceWorker, { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, [enDesarrollo]);
  return null;
}
