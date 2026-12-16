import { describe, expect, it } from "vitest";
import { empeoroElTiempo } from "@/dominio/tiempos";

describe("empeoroElTiempo", () => {
  it("avisa cuando pasa de 3 veces la base y de 5 ms de diferencia", () => {
    expect(empeoroElTiempo(82, 0.7)).toBe(true);
    expect(empeoroElTiempo(10, 3)).toBe(true);
  });

  it("no avisa si la diferencia es de 5 ms o menos, aunque sea más de 3 veces", () => {
    expect(empeoroElTiempo(4, 0.7)).toBe(false);
    expect(empeoroElTiempo(5.5, 0.7)).toBe(false);
  });

  it("no avisa si no pasa de 3 veces la base, aunque la diferencia sea grande", () => {
    expect(empeoroElTiempo(300, 100)).toBe(false);
    expect(empeoroElTiempo(842, 827)).toBe(false);
  });

  it("no avisa al mejorar", () => {
    expect(empeoroElTiempo(1, 80)).toBe(false);
  });
});
