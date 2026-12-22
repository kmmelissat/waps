"use client";
import Link from "next/link";
import { paleta } from "../_componentes/paleta";
import { Button, buttonVariants } from "../_componentes/ui/button";

export default function ErrorDeCompras({ retry }: { readonly retry: () => void }) {
  return (
    <div className={`min-h-dvh ${paleta.lienzo} px-5 pt-6`}>
      <div className="mx-auto max-w-[1180px] lg:px-12 lg:pt-8">
        <div role="alert" className="mt-8 rounded-xl border border-border bg-white p-8 text-center">
          <h1 className="text-xl font-bold">No pudimos cargar las órdenes de compra</h1>
          <p className="mx-auto mt-2 max-w-[44ch] text-muted-foreground">No se perdió nada. Inténtalo de nuevo; si sigue pasando, revisa tu conexión.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button size="lg" onClick={retry}>
              Reintentar
            </Button>
            <Link href="/inventario" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Ir al inventario
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
