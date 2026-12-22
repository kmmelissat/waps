import "server-only";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { leerEntorno } from "@/config/entorno";
import { baseDeDatos } from "@/datos/cliente";
import { buscarUsuarioPorCorreo } from "@/datos/usuarios";
import { crearLimitador } from "@/dominio/limite-de-intentos";
import { roles, type Rol } from "@/dominio/tipos";
import { ipDelCliente } from "./ip-del-cliente";

export interface SesionUsuario {
  readonly id: string;
  readonly nombre: string;
  readonly rol: Rol;
  readonly sucursalesIds: readonly string[];
}

declare module "next-auth" {
  interface Session {
    usuario?: SesionUsuario;
  }
}

interface SesionDeAcceso {
  readonly id: string;
  readonly name: string;
  readonly usuario: SesionUsuario;
}

const esquemaSesion =z.object({
  id: z.string(),
  nombre: z.string(),
  rol: z.enum(roles),
  sucursalesIds: z.array(z.string()),
});

const esquemaCredenciales = z.object({ correo: z.string().min(1), clave: z.string().min(1) });

const ventanaDeAccesoMs = 15 * 60 * 1000;
const limitePorCorreo = crearLimitador({ maximo: 10, ventanaMs: ventanaDeAccesoMs });
const limitePorOrigen = crearLimitador({ maximo: 30, ventanaMs: ventanaDeAccesoMs });
const hashFalso = bcrypt.hashSync("clave-inexistente-para-igualar-tiempos", 10);

/** Seguridad · Vaciar los contadores de intentos de acceso (para pruebas) */
export function reiniciarIntentosDeAcceso(): void {
  limitePorCorreo.reiniciar();
  limitePorOrigen.reiniciar();
}

/** Seguridad · Decidir si se acepta cualquier Host: solo cuando no hay URL pública configurada */
export function confiarEnElHost(urlPublica: string | undefined): boolean {
  return urlPublica === undefined || urlPublica === "";
}

/** Seguridad · Validar correo y clave con límite de intentos y tiempo de respuesta parejo */
export async function autorizar(entrada: unknown, origen: string): Promise<SesionDeAcceso | null> {
  const credenciales = esquemaCredenciales.safeParse(entrada);
  if (!credenciales.success) {
    return null;
  }
  const ahora = Date.now();
  const correo = credenciales.data.correo.trim().toLowerCase();
  if (limitePorOrigen.superado(origen, ahora) || limitePorCorreo.superado(correo, ahora)) {
    return null;
  }
  const encontrado = await buscarUsuarioPorCorreo(baseDeDatos(), correo);
  const claveCorrecta = await bcrypt.compare(credenciales.data.clave, encontrado?.claveHash ?? hashFalso);
  if (encontrado === null || !encontrado.activo || !claveCorrecta) {
    limitePorOrigen.registrar(origen, ahora);
    limitePorCorreo.registrar(correo, ahora);
    return null;
  }
  const usuario: SesionUsuario = {
    id: encontrado.id,
    nombre: encontrado.nombre,
    rol: encontrado.rol,
    sucursalesIds: encontrado.sucursalesIds,
  };
  return { id: usuario.id, name: usuario.nombre, usuario };
}

/** Seguridad · Origen de un intento de acceso, con la misma regla de IP que el resto de la app */
export function origenDeLaPeticion(peticion: Request | undefined, cabeceraDeConfianza: string | undefined): string {
  return peticion === undefined ? "local" : ipDelCliente(peticion.headers, cabeceraDeConfianza);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: leerEntorno().AUTH_SECRET,
  trustHost: confiarEnElHost(leerEntorno().AUTH_URL),
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { correo: {}, clave: {} },
      authorize(entrada, peticion) {
        return autorizar(entrada, origenDeLaPeticion(peticion, leerEntorno().CABECERA_DE_IP_DE_CONFIANZA));
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      const entrante: unknown = user;
      if (typeof entrante === "object" && entrante !== null && "usuario" in entrante) {
        token["usuario"] = entrante.usuario;
      }
      return token;
    },
    session({ session, token }) {
      const leido = esquemaSesion.safeParse(token["usuario"]);
      if (leido.success) {
        session.usuario = leido.data;
      }
      return session;
    },
  },
});
