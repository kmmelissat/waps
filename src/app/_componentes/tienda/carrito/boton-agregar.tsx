"use client";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "../../ui/button";
import { agregarAlCarrito, useCarrito, type ResultadoDeAgregar } from "./almacen";

export function BotonAgregarAlCarrito({
  productoId,
  nombre,
  precioCentavos,
  porUnidad,
  agotado,
}: {
  readonly productoId: string;
  readonly nombre: string;
  readonly precioCentavos: number;
  readonly porUnidad: boolean;
  readonly agotado: boolean;
}) {
  const carrito = useCarrito();
  const [resultado, setResultado] = useState<ResultadoDeAgregar | null>(null);
  const enElCarrito = carrito.lineas.some((linea) => linea.productoId === productoId);

  if (agotado) {
    return (
      <Button size="lg" disabled className="w-full lg:w-fit">
        Agotado
      </Button>
    );
  }
  const yaEsta = porUnidad && enElCarrito;
  return (
    <div className="grid min-w-0 flex-1 gap-3 lg:flex-none">
      <Button
        size="lg"
        className="w-full bg-(--marca-enlace) text-[17px] font-normal text-white lg:w-fit lg:min-w-60"
        disabled={yaEsta}
        onClick={() => {
          setResultado(agregarAlCarrito({ productoId, nombre, precioCentavos, porUnidad }));
        }}
      >
        {yaEsta ? "Ya está en tu carrito" : "Agregar al carrito"}
      </Button>
      <div role="status" className="min-h-6 text-sm">
        {resultado === "agregado" ? (
          <span className="inline-flex items-center gap-3">
            <b className="font-semibold">Agregado al carrito</b>
            <Link href="/tienda/carrito" className={`${buttonVariants({ variant: "link" })} h-11 px-0 text-foreground underline`}>
              Ver carrito
            </Link>
          </span>
        ) : null}
        {resultado === "ya_estaba" ? <span className="text-muted-foreground">Ya llegaste al máximo de este producto.</span> : null}
        {resultado === "lleno" ? <span className="text-destructive">Tu carrito está lleno. Quita algo para agregar más.</span> : null}
      </div>
    </div>
  );
}
