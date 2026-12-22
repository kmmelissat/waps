import { atenderVencimientoProgramado } from "@/servidor/vencer-reservas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(solicitud: Request): Promise<Response> {
  const resultado = await atenderVencimientoProgramado(solicitud.headers.get("authorization"));
  if (resultado.estado === "rechazado") {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }
  if (resultado.estado === "agotado") {
    return Response.json({ error: "límite de duración agotado" }, { status: 504 });
  }
  return Response.json({ vencidos: resultado.vencidos });
}
