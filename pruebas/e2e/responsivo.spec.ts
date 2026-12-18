import { expect, test, type Page } from "@playwright/test";

const anchos = [375, 1280] as const;

async function sinScrollHorizontal(page: Page) {
  const medidas = await page.evaluate(() => ({
    contenido: document.documentElement.scrollWidth,
    ventana: window.innerWidth,
    anchos: [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((elemento) => elemento.getBoundingClientRect().right > window.innerWidth + 0.5)
      .slice(0, 4)
      .map((elemento) => `${elemento.tagName}.${elemento.getAttribute("class")?.slice(0, 60) ?? ""}`),
  }));
  expect(medidas.contenido, `Se pasan del ancho: ${medidas.anchos.join(" | ")}`).toBeLessThanOrEqual(medidas.ventana);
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
      await page.getByRole("combobox", { name: "Sucursal" }).selectOption({ label: "Santa Tecla" });
      await expect(page.getByText(/productos en Santa Tecla/)).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-inventario-sucursal.png`, fullPage: true });
    });

    test("la lista de pedidos y su detalle no tienen scroll horizontal", async ({ page }) => {
      await page.goto("/login");
      await page.getByLabel("Correo").fill("dueno@ejemplo.test");
      await page.getByLabel("Clave").fill("demo-1234");
      await page.getByRole("button", { name: "Entrar" }).click();
      await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
      await page.goto("/pedidos");
      await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();
      const filas = ancho === 375 ? page.getByRole("list", { name: "Pedidos" }).getByRole("listitem") : page.getByRole("table", { name: "Pedidos" }).getByRole("row");
      await expect(filas.nth(2)).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await expect(page.getByRole("button", { name: "Ver más" })).toBeVisible();
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-pedidos.png`, fullPage: true });

      const antes = await filas.count();
      await page.getByRole("button", { name: "Ver más" }).click();
      await expect.poll(async () => filas.count()).toBeGreaterThan(antes);
      await sinScrollHorizontal(page);

      await page.goto("/pedidos?estado=cancelados");
      await expect(page.getByText("Vencido").filter({ visible: true }).first()).toBeVisible();
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-pedidos-cancelados.png`, fullPage: true });
      const delVencido = ancho === 375 ? page.getByRole("link").filter({ hasText: "Vencido" }) : page.getByRole("row").filter({ hasText: "Vencido" }).getByRole("link");
      await delVencido.first().click();
      await expect(page.getByText(/^Venció el /)).toBeVisible();
      await expect(page.getByRole("list", { name: "Historial del pedido" }).getByText(/ · por Sistema$/)).toHaveCount(1);
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-pedido-vencido.png`, fullPage: true });

      await page.goto("/pedidos?estado=por-pagar");
      await page.getByRole("link", { name: /^P-/ }).first().click();
      await expect(page.getByText(/Vence en \d+ h/).first()).toBeVisible();
      await expect(page.getByRole("list", { name: "Productos del pedido" }).getByRole("listitem").first()).toBeVisible();
      await sinScrollHorizontal(page);
      await page.screenshot({ path: `evidencia/responsivo-${ancho}-pedido-detalle.png`, fullPage: true });
    });
  });
}
