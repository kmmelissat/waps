"use client";

import { useEffect } from "react";
import { rutaDelServiceWorker } from "@/config/sin-conexion";

export function RegistroDelServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(rutaDelServiceWorker, { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);
  return null;
}
