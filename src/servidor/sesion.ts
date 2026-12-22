import "server-only";
import { baseDeDatos } from "@/datos/cliente";
import { usuarioEstaActivo } from "@/datos/usuarios";
import { auth, type SesionUsuario } from "./auth";

export async function sesionActual(): Promise<SesionUsuario | null> {
  const sesion = await auth();
  const usuario = sesion?.usuario;
  if (usuario === undefined || !(await usuarioEstaActivo(baseDeDatos(), usuario.id))) {
    return null;
  }
  return usuario;
}
