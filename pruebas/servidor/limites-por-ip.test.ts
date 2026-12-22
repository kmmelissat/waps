import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const entrante = vi.hoisted(() => ({ cabeceras: new Headers() }));

vi.mock("next/headers", () => ({ headers: () => Promise.resolve(entrante.cabeceras) }));

const { dentroDelLimite, reiniciarLimites } = await import("@/servidor/limites");

beforeEach(() => {
  reiniciarLimites();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function intentosPermitidos(cabeceraPorIntento: (intento: number) => Record<string, string>): Promise<number> {
  let permitidos = 0;
  for (let intento = 0; intento < 40; intento += 1) {
    entrante.cabeceras = new Headers(cabeceraPorIntento(intento));
    if (await dentroDelLimite("buscarPorCodigo")) {
      permitidos += 1;
    }
  }
  return permitidos;
}

describe("el límite de acceso no se salta cambiando x-forwarded-for", () => {
  it("sin cabecera de confianza, inventar el primer valor no da cupo nuevo", async () => {
    const permitidos = await intentosPermitidos((intento) => ({ "x-forwarded-for": `10.0.0.${intento}, 203.0.113.7` }));
    expect(permitidos).toBe(10);
  });

  it("con x-forwarded-for de confianza, cuenta por el valor del proxy aunque el cliente invente el primero", async () => {
    vi.stubEnv("CABECERA_DE_IP_DE_CONFIANZA", "x-forwarded-for");
    const permitidos = await intentosPermitidos((intento) => ({ "x-forwarded-for": `10.0.0.${intento}, 203.0.113.7` }));
    expect(permitidos).toBe(10);
  });

  it("clientes distintos según la cabecera de confianza tienen cupos separados", async () => {
    vi.stubEnv("CABECERA_DE_IP_DE_CONFIANZA", "x-real-ip");
    const permitidos = await intentosPermitidos((intento) => ({ "x-real-ip": `203.0.113.${intento}` }));
    expect(permitidos).toBe(40);
  });
});
