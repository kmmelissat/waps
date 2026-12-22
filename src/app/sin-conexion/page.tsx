import type { Metadata } from "next";
import { textosSinConexion } from "@/config/sin-conexion";

export const metadata: Metadata = { title: textosSinConexion.titulo, robots: { index: false } };

export default function PaginaSinConexion() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-start justify-center gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">{textosSinConexion.titulo}</h1>
      <p className="text-base text-muted-foreground">{textosSinConexion.explicacion}</p>
      <a href="/" className="inline-flex h-11 min-w-11 items-center justify-center rounded-lg bg-primary px-5 text-base font-semibold text-primary-foreground">
        {textosSinConexion.reintentar}
      </a>
    </main>
  );
}
