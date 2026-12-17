import { FormularioDeAcceso } from "./formulario-de-acceso";

export default function PaginaDeAcceso() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6 lg:max-w-5xl lg:flex-row lg:items-center lg:gap-16">
      <section className="lg:flex-1">
        <h1 className="text-3xl font-bold lg:text-5xl">Comercio</h1>
        <p className="mt-3 hidden max-w-md text-lg text-muted-foreground lg:block">
          Existencias por sucursal y pedidos en un solo lugar.
        </p>
      </section>
      <section className="lg:w-full lg:max-w-md lg:rounded-2xl lg:bg-card lg:p-8 lg:shadow-sm">
        <FormularioDeAcceso />
      </section>
    </main>
  );
}
