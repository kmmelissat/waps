import { redirect } from "next/navigation";
import { textosDeCuenta as textos } from "@/config/textos-de-cuenta";
import { listarUsuarios } from "@/servidor/acciones/usuarios";
import { quienSoy } from "@/servidor/acciones/sesion";
import { PanelShell } from "../_componentes/panel/panel-shell";
import { Tarjeta, TituloDePagina } from "../_componentes/panel/piezas";
import { AdministrarUsuarios } from "./administrar-usuarios";
import { FormularioDeClave } from "./formulario-de-clave";

export const dynamic = "force-dynamic";

export default async function PaginaDeCuenta() {
  const [yo, lista] = await Promise.all([quienSoy({}), listarUsuarios({})]);
  if (!yo.ok && yo.error === "sin_sesion") {
    redirect("/login");
  }
  return (
    <PanelShell activo="cuenta">
      <TituloDePagina titulo={textos.titulo} texto={textos.explicacion} />
      <Tarjeta className="mt-8">
        <h2 className="mb-4 text-xl font-bold tracking-tight">{textos.claveTitulo}</h2>
        <FormularioDeClave />
      </Tarjeta>
      {lista.ok ? (
        <div className="mt-10">
          <AdministrarUsuarios usuarios={lista.datos.usuarios} sucursales={lista.datos.sucursales} yoId={lista.datos.yoId} />
        </div>
      ) : null}
    </PanelShell>
  );
}
