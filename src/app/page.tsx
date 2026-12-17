import { redirect } from "next/navigation";
import { consultarExistenciasPermitidas } from "@/servidor/acciones/existencias";
import { BotonSalir } from "./boton-salir";

export const dynamic = "force-dynamic";

interface Fila {
  readonly sku: string;
  readonly producto: string;
  readonly sucursal: string;
  readonly disponible: number;
  readonly reservada: number;
}

export default async function PaginaPrincipal() {
  const resultado = await consultarExistenciasPermitidas({});
  if (!resultado.ok && resultado.error === "sin_sesion") {
    redirect("/login");
  }
  const filas: readonly Fila[] = resultado.ok ? resultado.datos : [];
  const sinAcceso = !resultado.ok && resultado.error === "no_autorizado";

  return (
    <div className="min-h-dvh">
      <header className="border-b border-border/60 bg-card">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 lg:px-8 lg:py-5">
          <h1 className="text-2xl font-bold lg:text-3xl">Existencias</h1>
          <BotonSalir />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-6 md:max-w-3xl lg:max-w-6xl lg:px-8 lg:py-8">
      {sinAcceso ? (
        <p className="rounded-xl bg-card p-4 text-muted-foreground">Tu rol no tiene acceso al inventario.</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 lg:grid-cols-3 lg:gap-4" aria-label="Existencias por sucursal">
          {filas.map((fila) => (
            <li key={`${fila.sku}-${fila.sucursal}`} className="flex items-center justify-between rounded-xl bg-card p-4 shadow-sm">
              <div>
                <p className="font-medium">{fila.producto}</p>
                <p className="text-sm text-muted-foreground">{fila.sucursal}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold">{fila.disponible}</p>
                <p className="text-xs text-muted-foreground">{fila.reservada} reservadas</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      </main>
    </div>
  );
}
