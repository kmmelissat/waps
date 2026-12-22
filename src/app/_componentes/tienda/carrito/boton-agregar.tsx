"use client";
import { Check, ShoppingBag } from "lucide-react";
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
      <Button size="lg" disabled className="min-w-0 flex-1 shrink">
        Agotado
      </Button>
    );
  }
  const yaEsta = porUnidad && enElCarrito;
  return (
    <div className="grid min-w-0 flex-1 gap-2">
      <Button
        size="lg"
        className="w-full gap-2 text-[17px] font-semibold transition-[filter,transform] duration-200 ease-out hover:brightness-95 active:scale-[0.98]"
        disabled={yaEsta}
        onClick={() => {
          setResultado(agregarAlCarrito({ productoId, nombre, precioCentavos, porUnidad }));
        }}
      >
        {yaEsta ? <Check aria-hidden="true" className="size-5" /> : <ShoppingBag aria-hidden="true" className="size-5" />}
        {yaEsta ? "Ya está en tu carrito" : "Agregar al carrito"}
      </Button>
      <div role="status" className="min-h-6 text-sm">
        {resultado === "agregado" ? (
          <span className="entrada inline-flex items-center gap-3">
            <b className="inline-flex items-center gap-1.5 font-semibold text-(--tienda-marca-texto)">
              <Check aria-hidden="true" className="size-4" />
              Agregado al carrito
            </b>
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
