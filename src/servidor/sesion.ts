import "server-only";
import { auth, type SesionUsuario } from "./auth";

export async function sesionActual(): Promise<SesionUsuario | null> {
  const sesion = await auth();
  return sesion?.usuario ?? null;
}
