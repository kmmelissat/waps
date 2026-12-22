import { describe, expect, it } from "vitest";
import { motivoDeRechazoDeBase } from "@/dominio/proteccion-base";
import { nombreDeBaseDePrueba, urlDeBaseDePrueba } from "@/config/base-de-prueba";

describe("la base de pruebas de cada sesión", () => {
  it("sin nombre usa comercio_test, como hasta ahora", () => {
    expect(nombreDeBaseDePrueba(undefined)).toBe("comercio_test");
    expect(nombreDeBaseDePrueba("")).toBe("comercio_test");
    expect(urlDeBaseDePrueba(undefined)).toBe("postgres://comercio:comercio@localhost:5433/comercio_test");
  });

  it("acepta una base propia que empiece con comercio_ y termine en _test", () => {
    expect(nombreDeBaseDePrueba("comercio_sesion_a_test")).toBe("comercio_sesion_a_test");
    expect(urlDeBaseDePrueba("comercio_b_test")).toBe("postgres://comercio:comercio@localhost:5433/comercio_b_test");
  });

  it("rechaza nombres que podrían tocar otra base o inyectar SQL", () => {
    for (const malo of ["comercio_dev", "comercio_test; drop database comercio_dev", "otra_test", "comercio_A_test", "comercio__test", "comercio_ test", '"comercio_test"']) {
      expect(() => nombreDeBaseDePrueba(malo), malo).toThrow();
    }
  });

  it("toda base aceptada pasa la protección de bases locales", () => {
    for (const nombre of ["comercio_test", "comercio_a_test", "comercio_sesion_2_test"]) {
      expect(motivoDeRechazoDeBase(urlDeBaseDePrueba(nombre))).toBeNull();
    }
  });
});
