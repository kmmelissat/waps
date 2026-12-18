import { redirect } from "next/navigation";
import { inventarioPorProducto } from "@/servidor/acciones/panel";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TablaDeInventario } from "./tabla-de-inventario";

export const dynamic = "force-dynamic";

export default async function PaginaDeInventario() {
  const resultado = await inventarioPorProducto({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="inventario">
      <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Solo lectura</p>
      <h1 className="mt-1.5 text-[clamp(34px,6vw,52px)] leading-none font-light tracking-tighter">Inventario</h1>
      <p className="mt-2 text-muted-foreground">Disponible por producto y sucursal. R = reservadas.</p>
      {resultado.ok ? (
        resultado.datos.sucursales.length === 0 ? (
          <p className="mt-8 rounded-2xl bg-muted p-4 text-muted-foreground">Tu usuario no tiene sucursales asignadas. Pide al dueño que te asigne una.</p>
        ) : (
          <TablaDeInventario datos={resultado.datos} />
        )
      ) : (
        <p className="mt-8 rounded-2xl bg-muted p-4 text-muted-foreground">Tu rol no tiene acceso al inventario.</p>
      )}
    </PanelShell>
  );
}
