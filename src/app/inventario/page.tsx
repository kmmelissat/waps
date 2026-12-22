import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { listarOrdenes } from "@/servidor/acciones/compras";
import { inventarioPorProducto } from "@/servidor/acciones/panel";
import { listarProductosDelCatalogo } from "@/servidor/acciones/productos";
import { quienSoy } from "@/servidor/acciones/sesion";
import { ListaDeOrdenes } from "../compras/lista-de-ordenes";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { TituloDePagina } from "../_componentes/panel/piezas";
import { buttonVariants } from "../_componentes/ui/button";
import { TablaDeInventario } from "./tabla-de-inventario";

export const dynamic = "force-dynamic";

const pestanas = [
  { clave: "productos", etiqueta: "Productos" },
  { clave: "compras", etiqueta: "Órdenes de compra" },
] as const;

export default async function PaginaDeInventario({ searchParams }: { readonly searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  const pestana = vista === "compras" ? "compras" : "productos";
  const resultado = await inventarioPorProducto({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  const yo = await quienSoy({});
  const esDueno = yo.ok && yo.datos.rol === "dueno";
  const catalogo = esDueno ? await listarProductosDelCatalogo({}) : null;
  const ordenes = pestana === "compras" ? await listarOrdenes({}) : null;
  const fichas = catalogo?.ok ? catalogo.datos.map((p) => ({ id: p.id, sku: p.sku, precioCentavos: p.precioCentavos, activo: p.activo })) : [];

  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo="Inventario" texto="Productos, existencias por sucursal y órdenes de compra en un solo lugar.">
        {esDueno ? (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link href="/inventario/carga" className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}>
              <Upload aria-hidden="true" className="size-4" />
              Cargar desde Excel
            </Link>
            <Link href="/inventario/productos/nuevo" className={buttonVariants({ className: "w-full sm:w-auto" })}>
              <Plus aria-hidden="true" className="size-4" />
              Nuevo producto
            </Link>
          </div>
        ) : null}
      </TituloDePagina>
      {esDueno ? (
        <nav aria-label="Secciones del inventario" className="mt-5 flex gap-1 border-b border-border">
          {pestanas.map((p) => (
            <Link
              key={p.clave}
              href={p.clave === "productos" ? "/inventario" : "/inventario?vista=compras"}
              aria-current={pestana === p.clave ? "page" : undefined}
              className="-mb-px inline-flex min-h-11 items-center border-b-2 border-transparent px-4 text-sm font-semibold text-muted-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground"
            >
              {p.etiqueta}
            </Link>
          ))}
        </nav>
      ) : null}
      {pestana === "compras" && ordenes !== null ? (
        <ListaDeOrdenes lista={ordenes} />
      ) : resultado.ok ? (
        resultado.datos.sucursales.length === 0 ? (
          <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Tu usuario no tiene sucursales asignadas. Pide al dueño que te asigne una.</p>
        ) : (
          <TablaDeInventario datos={resultado.datos} fichas={fichas} esDueno={esDueno} />
        )
      ) : (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Tu rol no tiene acceso al inventario.</p>
      )}
    </PanelShell>
  );
}
