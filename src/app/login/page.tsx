import { marcaDelComercio } from "@/servidor/acciones/panel";
import { InsigniaDemo, Logo } from "../_componentes/panel/logo";
import { FormularioDeAcceso } from "./formulario-de-acceso";

export default async function PaginaDeAcceso() {
  const marca = await marcaDelComercio({});
  const logo = marca.ok ? marca.datos.logoTexto : "comercio";
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-10 px-6 py-10 lg:max-w-6xl lg:flex-row lg:items-center lg:gap-24 lg:px-14">
      <section className="flex flex-col items-start gap-6 lg:flex-1">
        <div className="flex items-center gap-3">
          <Logo texto={logo} />
          <InsigniaDemo />
        </div>
        <div>
          <h1 className="text-[clamp(38px,8vw,76px)] leading-[1.02] font-light tracking-tighter">Entra a tu panel</h1>
          <p className="mt-4 max-w-sm text-base text-muted-foreground lg:text-lg">Existencias por sucursal y pedidos en un solo lugar. Datos de prueba.</p>
        </div>
      </section>
      <section className="lg:w-full lg:max-w-md lg:rounded-3xl lg:bg-muted lg:p-9">
        <FormularioDeAcceso />
      </section>
    </main>
  );
}
