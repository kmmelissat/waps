import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = { title: "Comercio" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function DisenoRaiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-SV">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
