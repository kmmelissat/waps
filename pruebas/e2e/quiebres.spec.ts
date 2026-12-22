import { expect, test, type Page } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";

const anchos = [375, 1280] as const;

async function entrar(page: Page, correo: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

for (const ancho of anchos) {
  test.describe(`quiebres a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("el dueño ve el resumen, la lista y la simulación", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/quiebres");
      await expect(page.getByRole("heading", { name: "Quiebres", level: 1 })).toBeVisible();
      await expect(page.getByRole("list", { name: "Resumen de quiebres" })).toBeVisible();
      const filas = page.getByRole("list", { name: "Productos por reponer" }).getByRole("listitem");
      await expect(filas.first()).toBeVisible();
      await expect(page.getByRole("heading", { name: "Qué tan bien avisa" })).toBeVisible();
      await expect(page.getByRole("link", { name: "30 días" })).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/quiebres-${ancho}-dueno.png`, fullPage: true });
    });

    test("cambiar los días de la simulación se queda en la pantalla", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/quiebres");
      await page.getByRole("link", { name: "180 días" }).click();
      await expect(page).toHaveURL(/dias=180/);
      await expect(page.getByRole("link", { name: "180 días" })).toHaveAttribute("aria-current", "true");
      await sinScrollHorizontal(page);
    });

    test("filtrar por un estado deja solo ese estado", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/quiebres?estado=sin_historial");
      const filas = page.getByRole("list", { name: "Productos por reponer" }).getByRole("listitem");
      const total = await filas.count();
      for (let indice = 0; indice < total; indice += 1) {
        await expect(filas.nth(indice)).toContainText("Sin historial");
      }
      await sinScrollHorizontal(page);
    });

    test("un estado sin productos muestra el mensaje vacío", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/quiebres?estado=inexistente");
      await expect(page.getByText("Ningún producto en este estado")).toBeVisible();
      await sinScrollHorizontal(page);
    });

    test("la sucursal ve solo lo suyo y no ve la simulación", async ({ page }) => {
      await entrar(page, "cascadas@ejemplo.test");
      await page.goto("/quiebres");
      await expect(page.getByRole("heading", { name: "Quiebres", level: 1 })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Qué tan bien avisa" })).toHaveCount(0);
      const sucursales = await page.getByRole("list", { name: "Productos por reponer" }).getByRole("listitem").locator("[data-sucursal]").allTextContents();
      expect(new Set(sucursales).size).toBeLessThanOrEqual(1);
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/quiebres-${ancho}-sucursal.png`, fullPage: true });
    });

    test("la navegación tiene la pestaña Quiebres", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      const navegacion = page.getByRole("navigation", { name: "Secciones" }).filter({ visible: true });
      await navegacion.getByRole("link", { name: "Quiebres" }).click();
      await expect(page).toHaveURL(/\/quiebres$/);
    });
  });
}
