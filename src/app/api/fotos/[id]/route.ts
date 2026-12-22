import { atenderFotoDeProducto } from "@/servidor/foto-de-producto";

export const dynamic = "force-dynamic";

export async function GET(solicitud: Request, contexto: { readonly params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await contexto.params;
  const foto = await atenderFotoDeProducto(id);
  if (foto === null) {
    return new Response("No encontrada", { status: 404 });
  }
  const etiqueta = `"${foto.version}"`;
  const cabeceras = { ETag: etiqueta, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };
  if (solicitud.headers.get("if-none-match") === etiqueta) {
    return new Response(null, { status: 304, headers: cabeceras });
  }
  return new Response(new Uint8Array(foto.contenido), { headers: { ...cabeceras, "Content-Type": foto.tipo, "Content-Length": String(foto.contenido.length) } });
}
