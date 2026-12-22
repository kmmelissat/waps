import { describe, expect, it } from "vitest";
import { configuracionDemoEnLaNube } from "@/config/demo-en-la-nube";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { anfitrionDeConfirmacion, confirmacionEsValida, motivoDeRechazoDeBaseRemota } from "@/dominio/base-remota";
import { motivoDeRechazoDeBase } from "@/dominio/proteccion-base";

const urlNube = "postgres://usuario:clave@ep-ejemplo.us-east-2.aws.neon.tech/demo?sslmode=require";

describe("base remota", () => {
  it("acepta una base en la nube con conexión cifrada", () => {
    expect(motivoDeRechazoDeBaseRemota(urlNube)).toBeNull();
    expect(motivoDeRechazoDeBaseRemota(urlNube.replace("postgres:", "postgresql:"))).toBeNull();
  });

  it.each([
    ["una URL inválida", "no es una url"],
    ["otro protocolo", "mysql://usuario:clave@host.ejemplo.com/demo?sslmode=require"],
    ["localhost", "postgres://comercio:comercio@localhost:5433/demo?sslmode=require"],
    ["localhost con nombre _dev", "postgres://comercio:comercio@localhost:5433/comercio_dev?sslmode=require"],
    ["127.0.0.1", "postgres://comercio:comercio@127.0.0.1:5433/demo?sslmode=require"],
    ["otra dirección de bucle", "postgres://comercio:comercio@127.0.0.2:5433/demo?sslmode=require"],
    ["0.0.0.0", "postgres://comercio:comercio@0.0.0.0:5433/demo?sslmode=require"],
    ["::1", "postgres://comercio:comercio@[::1]:5433/demo?sslmode=require"],
    ["sin nombre de base", "postgres://usuario:clave@host.ejemplo.com/?sslmode=require"],
    ["sin sslmode", "postgres://usuario:clave@host.ejemplo.com/demo"],
    ["sslmode=disable", "postgres://usuario:clave@host.ejemplo.com/demo?sslmode=disable"],
    ["sslmode=prefer", "postgres://usuario:clave@host.ejemplo.com/demo?sslmode=prefer"],
  ])("rechaza %s", (_nombre, url) => {
    expect(motivoDeRechazoDeBaseRemota(url)).not.toBeNull();
  });

  it("la protección de los scripts locales sigue rechazando la base en la nube", () => {
    expect(motivoDeRechazoDeBase(urlNube)).not.toBeNull();
    expect(motivoDeRechazoDeBase(urlNube.replace("/demo", "/demo_dev"))).not.toBeNull();
  });

  it("la protección de los scripts locales sigue aceptando solo localhost con _dev o _test", () => {
    expect(motivoDeRechazoDeBase("postgres://comercio:comercio@localhost:5433/comercio_dev")).toBeNull();
    expect(motivoDeRechazoDeBase("postgres://comercio:comercio@localhost:5433/comercio_a_test")).toBeNull();
    expect(motivoDeRechazoDeBase("postgres://comercio:comercio@localhost:5433/comercio")).not.toBeNull();
    expect(motivoDeRechazoDeBase("postgres://comercio:comercio@127.0.0.2:5433/comercio_dev")).not.toBeNull();
  });

  it("la confirmación pide escribir el anfitrión exacto", () => {
    expect(anfitrionDeConfirmacion(urlNube)).toBe("ep-ejemplo.us-east-2.aws.neon.tech");
    expect(confirmacionEsValida("ep-ejemplo.us-east-2.aws.neon.tech", urlNube)).toBe(true);
    expect(confirmacionEsValida("  ep-ejemplo.us-east-2.aws.neon.tech \n", urlNube)).toBe(true);
    expect(confirmacionEsValida("", urlNube)).toBe(false);
    expect(confirmacionEsValida("si", urlNube)).toBe(false);
    expect(confirmacionEsValida("demo", urlNube)).toBe(false);
  });
});

describe("configuración de la demo en la nube", () => {
  it("no trae nada de la marca de Waps", () => {
    const texto = JSON.stringify(configuracionDemoEnLaNube).toLowerCase();
    expect(texto).not.toContain("waps");
    expect(texto).not.toContain("50377449291");
    expect(configuracionDemoEnLaNube.nombre).toBe("Casa Boreal");
    expect(configuracionDemoEnLaNube.marca.nombreVisible).toBe("Casa Boreal");
    expect(configuracionDemoEnLaNube.contactos).toEqual([]);
  });

  it("no copia nombres ni direcciones reales de las sucursales", () => {
    const reales = configuracionTiendaCelulares.sucursales.flatMap((s) => [s.nombre, s.direccion ?? "", ...s.variantes]);
    const ficticias = configuracionDemoEnLaNube.sucursales.flatMap((s) => [s.nombre, s.direccion ?? "", ...s.variantes]);
    for (const real of reales.filter((texto) => texto !== "")) {
      expect(ficticias).not.toContain(real);
    }
  });

  it("conserva los códigos de sucursal y las categorías que usa la semilla", () => {
    expect(configuracionDemoEnLaNube.sucursales.map((s) => s.codigo)).toEqual(configuracionTiendaCelulares.sucursales.map((s) => s.codigo));
    expect(configuracionDemoEnLaNube.categorias).toEqual(configuracionTiendaCelulares.categorias);
    expect(configuracionDemoEnLaNube.pagos).toEqual(configuracionTiendaCelulares.pagos);
  });
});
