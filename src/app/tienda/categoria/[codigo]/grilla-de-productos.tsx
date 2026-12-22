"use client";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { catalogoDeLaTienda } from "@/servidor/acciones/tienda";
import { Button } from "../../../_componentes/ui/button";
import { TarjetaDeProducto, type ProductoParaTarjeta } from "../../../_componentes/tienda/tarjeta-de-producto";

interface Siguiente {
  readonly nombre: string;
  readonly id: string;
}

export function GrillaDeProductos({
  inicial,
  siguienteInicial,
  categoria,
  sucursalId,
  soloDisponibleHoy,
}: {
  readonly inicial: readonly ProductoParaTarjeta[];
  readonly siguienteInicial: Siguiente | null;
  readonly categoria: string;
  readonly sucursalId: string | null;
  readonly soloDisponibleHoy: boolean;
}) {
  const [productos, setProductos] = useState<readonly ProductoParaTarjeta[]>(inicial);
  const [siguiente, setSiguiente] = useState<Siguiente | null>(siguienteInicial);
  const [cargando, setCargando] = useState(false);
  const [fallo, setFallo] = useState(false);

  async function verMas() {
    if (siguiente === null) return;
    setCargando(true);
    setFallo(false);
    try {
      const respuesta = await catalogoDeLaTienda({
        categoria,
        ...(sucursalId === null ? {} : { sucursalId }),
        ...(soloDisponibleHoy ? { soloDisponibleHoy: true } : {}),
        despuesDe: siguiente,
      });
      if (respuesta.ok) {
        setProductos((anteriores) => [...anteriores, ...respuesta.datos.productos]);
        setSiguiente(respuesta.datos.siguiente);
      } else {
        setFallo(true);
      }
    } catch {
      setFallo(true);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div>
      <ul aria-label="Productos" className="grid grid-cols-2 gap-x-3.5 gap-y-8 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">
        {productos.map((producto) => (
          <li key={producto.id}>
            <TarjetaDeProducto producto={producto} />
          </li>
        ))}
      </ul>
      {fallo ? (
        <p role="alert" className="mt-8 text-center text-sm font-medium text-destructive">
          No pudimos cargar más.
        </p>
      ) : null}
      {siguiente === null ? null : (
        <div className="mt-10 flex justify-center">
          <Button size="lg" variant="outline" disabled={cargando} onClick={() => void verMas()}>
            {cargando ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
            {fallo ? "Reintentar" : "Ver más"}
          </Button>
        </div>
      )}
    </div>
  );
}
