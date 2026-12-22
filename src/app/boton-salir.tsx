"use client";
import { useRouter } from "next/navigation";
import { cerrarSesion } from "@/servidor/acciones/sesion";
import { estiloDeBotonDelPanel } from "./_componentes/panel/boton-del-panel";

export function BotonSalir() {
  const router = useRouter();
  async function salir() {
    await cerrarSesion({});
    router.push("/login");
    router.refresh();
  }
  return (
    <button type="button" className={estiloDeBotonDelPanel("borde")} onClick={() => void salir()}>
      Salir
    </button>
  );
}
