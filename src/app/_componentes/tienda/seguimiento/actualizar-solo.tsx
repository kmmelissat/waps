"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const cadaCuantosMs = 15_000;

export function ActualizarSolo() {
  const router = useRouter();

  useEffect(() => {
    function actualizar() {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }
    const reloj = window.setInterval(actualizar, cadaCuantosMs);
    document.addEventListener("visibilitychange", actualizar);
    return () => {
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", actualizar);
    };
  }, [router]);

  return null;
}
