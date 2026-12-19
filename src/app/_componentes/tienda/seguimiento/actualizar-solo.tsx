"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { intervaloDeActualizacionMs } from "@/config/tienda";

export function ActualizarSolo() {
  const router = useRouter();

  useEffect(() => {
    function actualizar() {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }
    const reloj = window.setInterval(actualizar, intervaloDeActualizacionMs);
    document.addEventListener("visibilitychange", actualizar);
    return () => {
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", actualizar);
    };
  }, [router]);

  return null;
}
