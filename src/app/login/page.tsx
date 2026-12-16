import { FormularioDeAcceso } from "./formulario-de-acceso";

export default function PaginaDeAcceso() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <h1 className="text-3xl font-bold">Comercio</h1>
      <FormularioDeAcceso />
    </main>
  );
}
