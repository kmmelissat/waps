import { ImageResponse } from "next/og";
import { colorDeFondoDeLaTienda, colorDeTexto } from "@/dominio/marca";
import { marcaDelComercio } from "@/servidor/acciones/panel";
import { tamanosDeIcono } from "../tamanos";

export const dynamic = "force-dynamic";

/** Instalación · Dibujar el ícono de la app con la inicial y los colores del comercio */
export async function GET(_: Request, contexto: { params: Promise<{ tamano: string }> }) {
  const { tamano } = await contexto.params;
  const lado = tamanosDeIcono.find((valor) => String(valor) === tamano);
  if (lado === undefined) return new Response(null, { status: 404 });
  const resultado = await marcaDelComercio({});
  const marca = resultado.ok ? resultado.datos : { nombreVisible: "Comercio", colorPrimario: colorDeTexto, textoSobrePrimario: colorDeFondoDeLaTienda };
  const inicial = marca.nombreVisible.trim().charAt(0).toUpperCase() || "C";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: marca.colorPrimario, color: marca.textoSobrePrimario, fontSize: lado * 0.5, fontWeight: 700 }}>
        {inicial}
      </div>
    ),
    { width: lado, height: lado },
  );
}
