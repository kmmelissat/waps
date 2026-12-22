import { eq } from "drizzle-orm";
import { rolDelAgente } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { usuario } from "../esquema";

const correoDelAgente = "agente@sistema.interno";

/** Agente · Obtener el usuario de sistema que firma las propuestas, creándolo sin acceso al inicio de sesión */
export async function obtenerActorAgente(ejecutor: Ejecutor): Promise<string> {
  const [existente] = await ejecutor.select({ id: usuario.id }).from(usuario).where(eq(usuario.rol, rolDelAgente));
  if (existente !== undefined) {
    return existente.id;
  }
  await ejecutor
    .insert(usuario)
    .values({ nombre: "Agente", correo: correoDelAgente, claveHash: "sin-acceso", rol: rolDelAgente })
    .onConflictDoNothing();
  const [creado] = await ejecutor.select({ id: usuario.id }).from(usuario).where(eq(usuario.correo, correoDelAgente));
  if (creado === undefined) {
    throw new Error("No se pudo crear el actor del agente");
  }
  return creado.id;
}
