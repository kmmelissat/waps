import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { textosDeProducto as textos } from "@/config/textos-de-producto";
import { datosDelFormularioDeProducto, fichaDelProducto, productoParaEditar } from "@/servidor/acciones/productos";
import { PanelShell } from "../../../_componentes/panel/panel-shell";
import { TituloDePagina } from "../../../_componentes/panel/piezas";
import { buttonVariants } from "../../../_componentes/ui/button";
import { FormularioDeProducto } from "../formulario-de-producto";
import { FotosDelProducto } from "../fotos-del-producto";

export const dynamic = "force-dynamic";

export default async function PaginaDeEditarProducto({ params }: { readonly params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [producto, datos, ficha] = await Promise.all([productoParaEditar({ id }), datosDelFormularioDeProducto({}), fichaDelProducto({ id })]);
  if (!producto.ok && producto.error === "sin_sesion") {
    redirect("/login");
  }
  if (!producto.ok && producto.error !== "no_autorizado") {
    notFound();
  }
  return (
    <PanelShell activo="inventario">
      <TituloDePagina titulo={textos.tituloDeEditar} texto={textos.textoDeEditar}>
        <Link href="/inventario/productos" className={buttonVariants({ variant: "outline", className: "w-full sm:w-auto" })}>
          {textos.volver}
        </Link>
      </TituloDePagina>
      {producto.ok && datos.ok ? (
        <>
          <FormularioDeProducto categorias={datos.datos.categorias} proveedores={datos.datos.proveedores} inicial={producto.datos} />
          <FotosDelProducto productoId={id} colores={producto.datos.colores} fotos={ficha.ok ? ficha.datos.fotos : []} fotoDeArchivo={ficha.ok ? ficha.datos.fotoDeArchivo : null} />
        </>
      ) : (
        <p className="mt-8 rounded-xl bg-white p-4 text-muted-foreground">Solo el dueño puede editar productos.</p>
      )}
    </PanelShell>
  );
}
