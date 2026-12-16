import "server-only";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { leerEntorno } from "@/config/entorno";
import { baseDeDatos } from "@/datos/cliente";
import { buscarUsuarioPorCorreo } from "@/datos/usuarios";
import { roles, type Rol } from "@/dominio/tipos";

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

const esquemaSesion = z.object({
  id: z.string(),
  nombre: z.string(),
  rol: z.enum(roles),
  sucursalesIds: z.array(z.string()),
});

const esquemaCredenciales = z.object({ correo: z.string().min(1), clave: z.string().min(1) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: leerEntorno().AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { correo: {}, clave: {} },
      async authorize(entrada) {
        const credenciales = esquemaCredenciales.safeParse(entrada);
        if (!credenciales.success) {
          return null;
        }
        const encontrado = await buscarUsuarioPorCorreo(baseDeDatos(), credenciales.data.correo);
        const claveValida =
          encontrado !== null && encontrado.activo && (await bcrypt.compare(credenciales.data.clave, encontrado.claveHash));
        if (encontrado === null || !claveValida) {
          return null;
        }
        const usuario: SesionUsuario = {
          id: encontrado.id,
          nombre: encontrado.nombre,
          rol: encontrado.rol,
          sucursalesIds: encontrado.sucursalesIds,
        };
        return { id: usuario.id, name: usuario.nombre, usuario };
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
