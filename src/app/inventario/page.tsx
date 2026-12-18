import { redirect } from "next/navigation";
import { inventarioPorProducto } from "@/servidor/acciones/panel";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TituloDePagina } from "../_componentes/panel/piezas";
import { TablaDeInventario } from "./tabla-de-inventario";

export const dynamic = "force-dynamic";

export default async function PaginaDeInventario() {
  const resultado = await inventarioPorProducto({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo="Inventario" texto="Disponible por producto y sucursal. R = reservadas." />
      {resultado.ok ? (
        resultado.datos.sucursales.length === 0 ? (
          <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Tu usuario no tiene sucursales asignadas. Pide al dueño que te asigne una.</p>
        ) : (
          <TablaDeInventario datos={resultado.datos} />
        )
      ) : (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Tu rol no tiene acceso al inventario.</p>
      )}
    </PanelShell>
  );
}
