import { redirect } from "next/navigation";
import Link from "next/link";
import { inventarioPorProducto } from "@/servidor/acciones/panel";
import { quienSoy } from "@/servidor/acciones/sesion";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TituloDePagina } from "../_componentes/panel/piezas";
import { buttonVariants } from "../_componentes/ui/button";
import { TablaDeInventario } from "./tabla-de-inventario";

export const dynamic = "force-dynamic";

export default async function PaginaDeInventario() {
  const resultado = await inventarioPorProducto({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  const yo = await quienSoy({});
  const esDueno = yo.ok && yo.datos.rol === "dueno";
  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo="Inventario" texto="Disponible por producto y sucursal. R = reservadas.">
        {esDueno ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link href="/inventario/productos" className={buttonVariants({ className: "w-full sm:w-auto" })}>
              Productos
            </Link>
            <Link href="/compras" className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}>
              Órdenes de compra
            </Link>
            <Link href="/inventario/carga" className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}>
              Cargar desde Excel
            </Link>
          </div>
        ) : null}
      </TituloDePagina>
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
