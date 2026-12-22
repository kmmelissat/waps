import type { Metadata, Viewport } from "next";
import type { CSSProperties, ReactNode } from "react";
import { esEntornoDeDesarrollo } from "@/config/entorno";
import { marcaDelComercio } from "@/servidor/acciones/panel";
import { RegistroDelServiceWorker } from "./_componentes/registro-del-service-worker";
import "./globals.css";

export const metadata: Metadata = { title: "Comercio" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export const dynamic = "force-dynamic";

export default async function DisenoRaiz({ children }: { children: ReactNode }) {
  const marca = await marcaDelComercio({});
  const variables: CSSProperties = marca.ok ? marca.datos.variables : {};
  return (
    <html lang="es-SV">
      <body className="min-h-dvh antialiased" style={variables}>
        {children}
        <RegistroDelServiceWorker enDesarrollo={esEntornoDeDesarrollo()} />
      </body>
    </html>
  );
}
