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
    });
  });
}
