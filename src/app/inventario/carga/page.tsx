import { redirect } from "next/navigation";
import { quienSoy } from "@/servidor/acciones/sesion";
import { PanelShell } from "../../_componentes/panel/panel-shell";
import { TituloDePagina } from "../../_componentes/panel/piezas";
import { AsistenteDeCarga } from "./asistente-de-carga";

export const dynamic = "force-dynamic";

export default async function PaginaDeCarga() {
  const yo = await quienSoy({});
  if (!yo.ok && yo.error === "sin_sesion") {
    redirect("/login");
  }
  const esDueno = yo.ok && yo.datos.rol === "dueno";
  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo="Cargar inventario desde Excel" texto="Sube tu archivo, revisa lo que se va a cargar y confirma. Nada se guarda hasta el último paso." />
      {esDueno ? <AsistenteDeCarga /> : <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Solo el dueño puede cargar inventario.</p>}
    </PanelShell>
  );
}
