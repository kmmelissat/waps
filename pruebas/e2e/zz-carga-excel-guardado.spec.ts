import { expect, test } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";
import { encabezadosDeEquipos, entrar, filaDeEquipo, libroConHojas, tipoXlsx } from "./ayudas-de-carga";

const anchos = [375, 1280] as const;

for (const ancho of anchos) {
  test.describe(`carga desde Excel, guardado, a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("paso 4: guardar pide confirmación con las dos cifras y muestra el resultado", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const base = (Date.now() % 100_000_000_000) * 5 + ancho;
      const archivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas: [filaDeEquipo(base), filaDeEquipo(base + 1), filaDeEquipo(base + 2, "Las Cascadas", "123")] }]);
      await page.locator("input[type=file]").setInputFiles({ name: `guardar-${ancho}-${base}.xlsx`, mimeType: tipoXlsx, buffer: archivo });
      await page.getByRole("button", { name: "Continuar" }).click();
      const guardar = page.getByRole("button", { name: "Guardar 2 filas" });
      await expect(guardar).toBeVisible();
      await guardar.click();
      const pregunta = page.getByRole("alertdialog");
      await expect(pregunta).toContainText("Se guardarán 2 filas y 1 se quedará fuera. ¿Guardar?");
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await pregunta.getByRole("button", { name: "Cancelar" }).click();
      await expect(pregunta).toBeHidden();
      await guardar.click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Guardar" }).click();
      await expect(page.getByRole("heading", { name: "Se guardaron 2 filas" })).toBeVisible();
      await expect(page.getByText("2 equipos y 0 productos por cantidad")).toBeVisible();
      await expect(page.getByRole("link", { name: "Ver inventario" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Descargar errores" })).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-4.png`, fullPage: true });
      const descarga = page.waitForEvent("download");
      await page.getByRole("button", { name: "Descargar errores" }).click();
      expect((await descarga).suggestedFilename()).toBe(`guardar-${ancho}-${base}-errores.xlsx`);
    });

    test("paso 4: mientras se guarda, el navegador avisa antes de salir, y deja de avisar al terminar", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const base = (Date.now() % 100_000_000_000) * 5 + ancho + 3000;
      const archivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas: [filaDeEquipo(base), filaDeEquipo(base + 1)] }]);
      await page.locator("input[type=file]").setInputFiles({ name: `salir-${ancho}-${base}.xlsx`, mimeType: tipoXlsx, buffer: archivo });
      await page.getByRole("button", { name: "Continuar" }).click();
      await page.getByRole("button", { name: "Guardar 2 filas" }).click();

      const avisaAlSalir = () =>
        page.evaluate(() => {
          const evento = new Event("beforeunload", { cancelable: true });
          window.dispatchEvent(evento);
          return evento.defaultPrevented;
        });
      expect(await avisaAlSalir()).toBe(false);

      let soltar: () => void = () => undefined;
      const retenida = new Promise<void>((resolver) => {
        soltar = resolver;
      });
      await page.route("**/inventario/carga", async (ruta) => {
        if (ruta.request().method() === "POST" && ruta.request().headers()["next-action"] !== undefined) {
          await retenida;
        }
        await ruta.continue();
      });
      await page.getByRole("alertdialog").getByRole("button", { name: "Guardar" }).click();
      await expect.poll(avisaAlSalir).toBe(true);
      soltar();
      await expect(page.getByRole("heading", { name: "Se guardaron 2 filas" })).toBeVisible();
      expect(await avisaAlSalir()).toBe(false);
    });

    for (const caso of [{ nombre: "otro archivo con los mismos IMEI", mismoArchivo: false, desfase: 1000 }, { nombre: "el mismo archivo", mismoArchivo: true, desfase: 2000 }]) {
      test(`paso 4: si ${caso.nombre} se guardó mientras tanto, no se guarda nada y se avisa`, async ({ page, context }) => {
        await entrar(page, "dueno@ejemplo.test");
        const base = (Date.now() % 100_000_000_000) * 5 + ancho + caso.desfase;
        const filas = [filaDeEquipo(base), filaDeEquipo(base + 1)];
        const archivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas }]);
        const otroArchivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas: filas.map((fila) => [`ALT-${fila[0] ?? ""}`, ...fila.slice(1)]) }]);
        await page.goto("/inventario/carga");
        await page.locator("input[type=file]").setInputFiles({ name: `primera-${ancho}-${base}.xlsx`, mimeType: tipoXlsx, buffer: archivo });
        await page.getByRole("button", { name: "Continuar" }).click();
        await expect(page.getByRole("button", { name: "Guardar 2 filas" })).toBeVisible();

        const otra = await context.newPage();
        await otra.goto("/inventario/carga");
        await otra.locator("input[type=file]").setInputFiles({ name: `segunda-${ancho}-${base}.xlsx`, mimeType: tipoXlsx, buffer: caso.mismoArchivo ? archivo : otroArchivo });
        await otra.getByRole("button", { name: "Continuar" }).click();
        await otra.getByRole("button", { name: "Guardar 2 filas" }).click();
        await otra.getByRole("alertdialog").getByRole("button", { name: "Guardar" }).click();
        await expect(otra.getByRole("heading", { name: "Se guardaron 2 filas" })).toBeVisible();
        await otra.close();

        await page.getByRole("button", { name: "Guardar 2 filas" }).click();
        await page.getByRole("alertdialog").getByRole("button", { name: "Guardar" }).click();
        await expect(page.getByRole("alert").filter({ hasText: "Algo cambió desde la revisión" })).toBeVisible();
        await expect(page.getByRole("heading", { name: /Se guardaron/ })).toHaveCount(0);
        await sinScrollHorizontal(page);
        if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
        await page.getByRole("button", { name: "Revisar de nuevo" }).click();
        if (caso.mismoArchivo) {
          await expect(page.getByRole("alert").filter({ hasText: "Este archivo ya se cargó" })).toBeVisible();
          return;
        }
        await expect(page.getByRole("button", { name: "Guardar 2 filas" })).toHaveCount(0);
        await expect(page.getByText("No hay filas que guardar")).toBeVisible();
        await page.screenshot({ path: `evidencia/carga-excel-${ancho}-revision-cambio.png`, fullPage: true });
      });
    }
  });
}
