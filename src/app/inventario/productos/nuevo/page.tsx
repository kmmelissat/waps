import Link from "next/link";
import { redirect } from "next/navigation";
import { textosDeProducto as textos } from "@/config/textos-de-producto";
import { datosDelFormularioDeProducto } from "@/servidor/acciones/productos";
import { PanelShell } from "../../../_componentes/panel/panel-shell";
import { TituloDePagina } from "../../../_componentes/panel/piezas";
import { buttonVariants } from "../../../_componentes/ui/button";
import { FormularioDeProducto } from "../formulario-de-producto";

export const dynamic = "force-dynamic";

export default async function PaginaDeProductoNuevo() {
  const datos = await datosDelFormularioDeProducto({});
  if (!datos.ok && datos.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo={textos.tituloDeNuevo} texto={textos.textoDeNuevo}>
        <Link href="/inventario/productos" className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}>
          {textos.volver}
        </Link>
      </TituloDePagina>
      {datos.ok ? (
        <FormularioDeProducto categorias={datos.datos.categorias} proveedores={datos.datos.proveedores} />
      ) : (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Solo el dueño puede crear productos.</p>
      )}
    </PanelShell>
  );
}
