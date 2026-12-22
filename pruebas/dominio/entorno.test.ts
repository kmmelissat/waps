import { describe, expect, it } from "vitest";
import { leerEntorno } from "@/config/entorno";

const secretoValido = "a".repeat(40);
const produccionCompleta = { NODE_ENV: "production", DATABASE_URL: "postgres://usuario:clave@base.interna:5432/comercio", AUTH_SECRET: secretoValido };

describe("entorno", () => {
  it("en desarrollo usa valores por defecto locales", () => {
    const entorno = leerEntorno({});
    expect(entorno.DATABASE_URL).toMatch(/localhost:5433\/comercio_dev$/);
    expect(entorno.AUTH_SECRET.length).toBeGreaterThan(0);
  });

  it("lee la clave de OpenAI y es opcional", () => {
    expect(leerEntorno({ OPENAI_API_KEY: "sk-prueba" }).OPENAI_API_KEY).toBe("sk-prueba");
    expect(leerEntorno(produccionCompleta).OPENAI_API_KEY).toBeUndefined();
  });

  it("en producción acepta una configuración completa", () => {
    expect(leerEntorno(produccionCompleta).AUTH_SECRET).toBe(secretoValido);
  });

  it("en producción falla si falta AUTH_SECRET", () => {
    expect(() => leerEntorno({ ...produccionCompleta, AUTH_SECRET: undefined })).toThrow(/AUTH_SECRET/);
  });

  it("en producción falla si falta DATABASE_URL", () => {
    expect(() => leerEntorno({ ...produccionCompleta, DATABASE_URL: undefined })).toThrow(/DATABASE_URL/);
  });

  it("en producción rechaza un secreto corto o el de desarrollo", () => {
    expect(() => leerEntorno({ ...produccionCompleta, AUTH_SECRET: "corto" })).toThrow(/AUTH_SECRET/);
    const secretoDeDesarrollo = leerEntorno({}).AUTH_SECRET;
    expect(() => leerEntorno({ ...produccionCompleta, AUTH_SECRET: secretoDeDesarrollo })).toThrow(/AUTH_SECRET/);
  });

  it("el mensaje de error no revela los valores", () => {
    expect(() => leerEntorno({ ...produccionCompleta, AUTH_SECRET: "clave-privada-corta" })).toThrow(/^(?!.*clave-privada-corta)/s);
  });

  it("durante la compilación de producción no exige variables", () => {
    expect(() => leerEntorno({ NODE_ENV: "production", NEXT_PHASE: "phase-production-build" })).not.toThrow();
  });
});
