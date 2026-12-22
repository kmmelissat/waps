import type { MetadataRoute } from "next";
import { colorDeFondoDeLaTienda, colorDeTexto } from "@/dominio/marca";
import { marcaDelComercio } from "@/servidor/acciones/panel";
import { tamanosDeIcono } from "./icon/tamanos";

export const dynamic = "force-dynamic";

/** Instalación · Armar el manifest de la app con el nombre y los colores del comercio */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const resultado = await marcaDelComercio({});
  const marca = resultado.ok ? resultado.datos : { nombreVisible: "Comercio", colorPrimario: colorDeTexto };
  return {
    name: marca.nombreVisible,
    short_name: marca.nombreVisible.slice(0, 12),
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: colorDeFondoDeLaTienda,
    theme_color: marca.colorPrimario,
    icons: tamanosDeIcono.flatMap((tamano) => [
      { src: `/icon/${tamano}`, sizes: `${tamano}x${tamano}`, type: "image/png", purpose: "any" as const },
      { src: `/icon/${tamano}`, sizes: `${tamano}x${tamano}`, type: "image/png", purpose: "maskable" as const },
    ]),
  };
}
