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
    <main className="mx-auto flex max-w-lg flex-col gap-4 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Existencias</h1>
        <BotonSalir />
      </header>
      {sinAcceso ? (
        <p className="rounded-xl bg-white p-4 text-slate-600">Tu rol no tiene acceso al inventario.</p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Existencias por sucursal">
          {filas.map((fila) => (
            <li key={`${fila.sku}-${fila.sucursal}`} className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm">
              <div>
                <p className="font-medium">{fila.producto}</p>
                <p className="text-sm text-slate-500">{fila.sucursal}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold">{fila.disponible}</p>
                <p className="text-xs text-slate-500">{fila.reservada} reservadas</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
