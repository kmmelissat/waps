"use client";
import { useRouter } from "next/navigation";
import { cerrarSesion } from "@/servidor/acciones/sesion";

export function BotonSalir() {
  const router = useRouter();
  async function salir() {
    await cerrarSesion({});
    router.push("/login");
    router.refresh();
  }
  return (
    <button type="button" onClick={() => void salir()} className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-medium">
      Salir
    </button>
  );
}
