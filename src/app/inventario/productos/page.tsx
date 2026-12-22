import Link from "next/link";
import { redirect } from "next/navigation";
import { textosDeProducto as textos } from "@/config/textos-de-producto";
import { listarProductosDelCatalogo } from "@/servidor/acciones/productos";
import { PanelShell } from "../../_componentes/panel/panel-shell";
import { TituloDePagina } from "../../_componentes/panel/piezas";
import { buttonVariants } from "../../_componentes/ui/button";
import { ListaDeProductos } from "./lista-de-productos";

export const dynamic = "force-dynamic";

export default async function PaginaDeProductos() {
  const resultado = await listarProductosDelCatalogo({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo={textos.tituloDeLista} texto={textos.textoDeLista}>
        {resultado.ok ? (
          <Link href="/inventario/productos/nuevo" className={buttonVariants({ className: "w-full sm:w-auto" })}>
            {textos.nuevo}
          </Link>
        ) : null}
      </TituloDePagina>
      {resultado.ok ? <ListaDeProductos productos={resultado.datos} /> : <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Solo el dueño puede administrar productos.</p>}
    </PanelShell>
  );
}
