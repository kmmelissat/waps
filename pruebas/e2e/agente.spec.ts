import { expect, test, type Page } from "@playwright/test";
import { sql } from "drizzle-orm";
import { urlDeBaseDePrueba } from "../../src/config/base-de-prueba";
import { conectarBaseLocal } from "../../src/datos/base-local";
import { obtenerActorAgente } from "../../src/datos/agente/actor";
import { iniciarCorrida } from "../../src/datos/agente/corridas";
import { aNuevaPropuesta, guardarPropuestas } from "../../src/datos/agente/propuestas";
import { esquemaPropuesta } from "../../src/dominio/agente/propuestas";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";

const anchos = [375, 1280] as const;

interface Existencia {
  readonly producto_id: string;
  readonly origen_id: string;
  readonly destino_id: string;
}

async function entrar(page: Page, correo: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

async function crearPropuestas(marca: string, cantidadDelTraslado: number): Promise<void> {
  const { db, sql: conexion } = conectarBaseLocal(urlDeBaseDePrueba(process.env.BASE_DE_PRUEBA), 2);
  try {
    const filas = (await db.execute(sql`
      select e.producto_id, e.sucursal_id as origen_id,
        (select s.id from sucursal s where s.id <> e.sucursal_id order by s.codigo limit 1) as destino_id
      from existencia e
      join producto p on p.id = e.producto_id
      join categoria c on c.id = p.categoria_id and c.rastreo = 'por_cantidad'
      where e.cantidad - e.reservada >= 5
      order by e.cantidad desc limit 1
    `)) as unknown as Existencia[];
    const base = filas[0];
    if (base === undefined) throw new Error("La semilla no trae un producto por cantidad con stock para trasladar");
    const nombres = (await db.execute(sql`
      select (select nombre from sucursal where id = ${base.origen_id}) as origen,
             (select nombre from sucursal where id = ${base.destino_id}) as destino
    `)) as unknown as { origen: string; destino: string }[];
    const origen = nombres[0]?.origen ?? "Origen";
    const destino = nombres[0]?.destino ?? "Destino";
    const propuestas = [
      esquemaPropuesta.parse({
        tipo: "traslado",
        productoId: base.producto_id,
        producto: `Traslado ${marca}`,
        origenId: base.origen_id,
        origen,
        destinoId: base.destino_id,
        destino,
        cantidad: cantidadDelTraslado,
        disponibleOrigen: 20,
        puntoDeReordenOrigen: 4,
        disponibleDestino: 1,
        puntoDeReordenDestino: 6,
      }),
      esquemaPropuesta.parse({
        tipo: "aviso",
        motivo: "faltan_datos",
        productoId: base.producto_id,
        producto: `Aviso ${marca}`,
        sucursalId: base.destino_id,
        sucursal: destino,
        faltan: ["proveedor", "costo"],
      }),
    ].map((propuesta) => aNuevaPropuesta(propuesta, `Explicación de plantilla de ${marca}.`));
    const agenteId = await obtenerActorAgente(db);
    const corridaId = await iniciarCorrida(db);
    await guardarPropuestas(db, { corridaId, agenteId, venceEn: new Date(Date.now() + 2 * 24 * 3_600_000), propuestas });
  } finally {
    await conexion.end();
  }
}

for (const ancho of anchos) {
  test.describe(`agente a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("el dueño ve las propuestas con su explicación y puede decidir", async ({ page }) => {
      await crearPropuestas(`ver-${ancho}`, 1);
      await entrar(page, "dueno@ejemplo.test");
      await expect(page.getByRole("link", { name: "Agente" }).first()).toBeAttached();
      await page.goto("/agente");
      await expect(page.getByRole("heading", { name: "Agente", level: 1 })).toBeVisible();
      const tarjeta = page.getByRole("article", { name: `Trasladar 1 de Traslado ver-${ancho}` });
      await expect(tarjeta).toContainText(`Explicación de plantilla de ver-${ancho}.`);
      await expect(tarjeta.getByRole("button", { name: "Aprobar" })).toBeVisible();
      await expect(tarjeta.getByRole("button", { name: "Rechazar" })).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/agente-${ancho}-dueno.png`, fullPage: true });
    });

    test("aprobar un traslado lo ejecuta y lo pasa a decididas", async ({ page }) => {
      await crearPropuestas(`aprobar-${ancho}`, 1);
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/agente");
      const tarjeta = page.getByRole("article", { name: `Trasladar 1 de Traslado aprobar-${ancho}` });
      await tarjeta.getByRole("button", { name: "Aprobar" }).click();
      const hoja = page.getByRole("dialog");
      await expect(hoja).toContainText("El stock se mueve ahora mismo");
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/agente-${ancho}-confirmar.png` });
      await hoja.getByRole("button", { name: "Aprobar" }).click();
      const decididas = page.getByRole("list", { name: "Decididas" });
      await expect(decididas.getByRole("article", { name: `Trasladar 1 de Traslado aprobar-${ancho}` })).toContainText("Aprobada y hecha");
      await expect(page.getByRole("list", { name: "Por decidir" }).getByRole("article", { name: `Trasladar 1 de Traslado aprobar-${ancho}` })).toHaveCount(0);
      await sinScrollHorizontal(page);
      await page.screenshot({ path: `evidencia/agente-${ancho}-decidida.png`, fullPage: true });
    });

    test("rechazar una propuesta y descartar un aviso no ejecutan nada", async ({ page }) => {
      await crearPropuestas(`rechazar-${ancho}`, 1);
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/agente");
      await page.getByRole("article", { name: `Trasladar 1 de Traslado rechazar-${ancho}` }).getByRole("button", { name: "Rechazar" }).click();
      const decididas = page.getByRole("list", { name: "Decididas" });
      await expect(decididas.getByRole("article", { name: `Trasladar 1 de Traslado rechazar-${ancho}` })).toContainText("Rechazada");
      const aviso = page.getByRole("article", { name: `Aviso rechazar-${ancho}` });
      await expect(aviso.getByRole("button", { name: "Aprobar" })).toHaveCount(0);
      await aviso.getByRole("button", { name: "Descartar aviso" }).click();
      await expect(decididas.getByRole("article", { name: `Aviso rechazar-${ancho}` })).toBeVisible();
    });

    test("si el stock ya no alcanza, aprobar deja la propuesta como no hecha", async ({ page }) => {
      await crearPropuestas(`fallar-${ancho}`, 90_000);
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/agente");
      await page.getByRole("article", { name: `Trasladar 90000 de Traslado fallar-${ancho}` }).getByRole("button", { name: "Aprobar" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Aprobar" }).click();
      const decididas = page.getByRole("list", { name: "Decididas" });
      await expect(decididas.getByRole("article", { name: `Trasladar 90000 de Traslado fallar-${ancho}` })).toContainText("No se pudo hacer");
    });

    test("una sucursal no ve el enlace ni las propuestas", async ({ page }) => {
      await entrar(page, "cascadas@ejemplo.test");
      await expect(page.getByRole("link", { name: "Agente" })).toHaveCount(0);
      await page.goto("/agente");
      await expect(page.getByText("Solo el dueño puede ver las propuestas del agente.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Aprobar" })).toHaveCount(0);
      await sinScrollHorizontal(page);
    });
  });
}
