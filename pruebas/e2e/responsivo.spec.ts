import { expect, test, type Page } from "@playwright/test";

const anchos = [375, 1280] as const;

async function sinScrollHorizontal(page: Page) {
  const medidas = await page.evaluate(() => ({
    contenido: document.documentElement.scrollWidth,
    ventana: window.innerWidth,
  }));
  expect(medidas.contenido).toBeLessThanOrEqual(medidas.ventana);
}

async function objetivosTactilesPequenos(page: Page) {
  return page.evaluate(() => {
    const candidatos = document.querySelectorAll<HTMLElement>("button, a[href], [role='button'], input:not([type='hidden'])");
    const pequenos: string[] = [];
    for (const elemento of candidatos) {
      const caja = elemento.getBoundingClientRect();
      if (caja.width === 0 || caja.height === 0) continue;
      if (caja.height < 44) {
        pequenos.push(`${elemento.tagName} "${elemento.innerText.trim()}" mide ${caja.height} px de alto`);
      }
    }
    return pequenos;
  });
}

for (const ancho of anchos) {
  test.describe(`a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("el acceso no tiene scroll horizontal", async ({ page }) => {
      await page.goto("/login");
      await expect(page.getByRole("heading", { name: "Entra a tu panel" })).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-acceso.png`, fullPage: true });
    });

    test("el panel del dueño no tiene scroll horizontal", async ({ page }) => {
      await page.goto("/login");
      await page.getByLabel("Correo").fill("dueno@ejemplo.test");
      await page.getByLabel("Clave").fill("demo-1234");
      await page.getByRole("button", { name: "Entrar" }).click();
      await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
      await expect(page.getByRole("list", { name: "Unidades por sucursal" }).getByRole("listitem").first()).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-resumen.png`, fullPage: true });
      await page.goto("/inventario");
      await expect(page.getByRole("heading", { name: "Inventario" })).toBeVisible();
      await expect(page.getByText(/\d+ productos/)).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-inventario.png`, fullPage: true });
    });
  });
}
