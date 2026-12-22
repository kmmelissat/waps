import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const buscar = vi.fn<(...argumentos: unknown[]) => Promise<unknown>>();

vi.mock("next-auth", () => ({ default: () => ({ handlers: {}, auth: () => null, signIn: () => null, signOut: () => null }) }));
vi.mock("next-auth/providers/credentials", () => ({ default: () => ({}) }));
vi.mock("@/datos/cliente", () => ({ baseDeDatos: () => ({}) }));
vi.mock("@/datos/usuarios", () => ({ buscarUsuarioPorCorreo: (...argumentos: unknown[]) => buscar(...argumentos) }));

const { autorizar, confiarEnElHost, reiniciarIntentosDeAcceso } = await import("@/servidor/auth");

const claveBuena = "clave-correcta-123";
const hash = await bcrypt.hash(claveBuena, 4);
const usuario = { id: "u1", nombre: "Ana", rol: "dueno", claveHash: hash, activo: true, sucursalesIds: ["s1"] };

describe("acceso", () => {
  beforeEach(() => {
    buscar.mockReset();
    reiniciarIntentosDeAcceso();
    vi.restoreAllMocks();
  });

  it("acepta credenciales correctas", async () => {
    buscar.mockResolvedValue(usuario);
    const resultado = await autorizar({ correo: "ana@x.com", clave: claveBuena }, "1.1.1.1");
    expect(resultado?.id).toBe("u1");
  });

  it("corta tras demasiados intentos fallidos aunque después llegue la clave correcta", async () => {
    buscar.mockResolvedValue(usuario);
    for (let i = 0; i < 10; i++) {
      await autorizar({ correo: "ana@x.com", clave: "mala" }, "1.1.1.1");
    }
    expect(await autorizar({ correo: "ana@x.com", clave: claveBuena }, "1.1.1.1")).toBeNull();
  });

  it("no cuenta los accesos correctos contra el límite", async () => {
    buscar.mockResolvedValue(usuario);
    for (let i = 0; i < 12; i++) {
      expect((await autorizar({ correo: "ana@x.com", clave: claveBuena }, "5.5.5.5"))?.id).toBe("u1");
    }
  });

  it("corta por origen aunque cambien los correos", async () => {
    buscar.mockResolvedValue(null);
    for (let i = 0; i < 30; i++) {
      await autorizar({ correo: `u${i}@x.com`, clave: "mala" }, "2.2.2.2");
    }
    buscar.mockResolvedValue(usuario);
    expect(await autorizar({ correo: "ana@x.com", clave: claveBuena }, "2.2.2.2")).toBeNull();
  });

  it("compara contra un hash falso cuando el usuario no existe", async () => {
    buscar.mockResolvedValue(null);
    const comparar = vi.spyOn(bcrypt, "compare");
    expect(await autorizar({ correo: "nadie@x.com", clave: "x" }, "3.3.3.3")).toBeNull();
    expect(comparar).toHaveBeenCalledTimes(1);
  });

  it("compara también cuando el usuario está inactivo y lo rechaza", async () => {
    buscar.mockResolvedValue({ ...usuario, activo: false });
    expect(await autorizar({ correo: "ana@x.com", clave: claveBuena }, "4.4.4.4")).toBeNull();
  });
});

describe("host de confianza", () => {
  it("sin URL pública (desarrollo) confía en el host recibido", () => {
    expect(confiarEnElHost(undefined)).toBe(true);
  });

  it("con URL pública no confía en cualquier host", () => {
    expect(confiarEnElHost("https://tienda.ejemplo.com")).toBe(false);
  });
});
