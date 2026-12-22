import { atenderRevisionProgramada } from "@/servidor/agente/revision-programada";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(solicitud: Request): Promise<Response> {
  const resultado = await atenderRevisionProgramada(solicitud.headers.get("authorization"));
  if (resultado.estado === "rechazado") {
    return Response.json({ error: "no autorizado" }, { status: 401 });
  }
  if (resultado.estado === "agotado") {
    return Response.json({ error: "límite de duración agotado" }, { status: 504 });
  }
  if (resultado.estado === "ocupada") {
    return Response.json({ error: "ya hay una revisión en curso" }, { status: 409 });
  }
  if (resultado.estado === "error") {
    return Response.json({ error: "la revisión falló" }, { status: 500 });
  }
  const { guardadas, repetidas, vencidas, usoIa } = resultado.revision;
  return Response.json({ guardadas, repetidas, vencidas, usoIa });
}
