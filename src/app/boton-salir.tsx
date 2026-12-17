"use client";
import { useRouter } from "next/navigation";
import { cerrarSesion } from "@/servidor/acciones/sesion";
import { Button } from "./_componentes/ui/button";

export function BotonSalir() {
  const router = useRouter();
  async function salir() {
    await cerrarSesion({});
    router.push("/login");
    router.refresh();
  }
  return (
    <Button type="button" variant="outline" onClick={() => void salir()}>
      Salir
    </Button>
  );
}
