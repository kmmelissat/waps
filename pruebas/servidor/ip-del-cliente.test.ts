import { describe, expect, it } from "vitest";
import { ipDelCliente } from "@/servidor/ip-del-cliente";

function cabeceras(valores: Record<string, string>): Headers {
  return new Headers(valores);
}

describe("la IP del cliente", () => {
  it("sin cabecera de confianza configurada no cree en ninguna cabecera", () => {
    const falsa = cabeceras({ "x-forwarded-for": "9.9.9.9", "x-real-ip": "8.8.8.8" });
    expect(ipDelCliente(falsa, undefined)).toBe("local");
  });

  it("con x-forwarded-for de confianza toma el valor que agregó el proxy, el último, y no el primero que manda el cliente", () => {
    const falsa = cabeceras({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 203.0.113.7" });
    expect(ipDelCliente(falsa, "x-forwarded-for")).toBe("203.0.113.7");
  });

  it("con otra cabecera de confianza usa solo esa", () => {
    const falsa = cabeceras({ "x-forwarded-for": "1.1.1.1", "cf-connecting-ip": "203.0.113.9" });
    expect(ipDelCliente(falsa, "cf-connecting-ip")).toBe("203.0.113.9");
  });

  it("si la cabecera de confianza no llega, cae a local", () => {
    expect(ipDelCliente(cabeceras({ "x-forwarded-for": "1.1.1.1" }), "cf-connecting-ip")).toBe("local");
  });

  it("ignora mayúsculas y espacios en el nombre de la cabecera configurada", () => {
    expect(ipDelCliente(cabeceras({ "x-real-ip": "203.0.113.5" }), " X-Real-IP ")).toBe("203.0.113.5");
  });
});
