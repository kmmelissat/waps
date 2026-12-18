import { expect, test, type Page } from "@playwright/test";

const anchos = [375, 1280] as const;
const secciones = ["Inicio", "Categorías", "Carrito", "Mi pedido"] as const;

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
  test.describe(`la tienda a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("es pública, dice Demo, usa la marca del comercio y se navega sin cuenta", async ({ page }) => {
      await page.goto("/tienda");
      await expect(page).toHaveURL(/\/tienda$/);
      const marca = page.getByRole("banner");
      await expect(marca.getByText("Demo", { exact: true })).toBeVisible();
      await expect(marca.getByLabel("waps")).toBeVisible();
      await expect(page.getByText(/Esto es un demo\. No se cobra nada\./)).toBeVisible();
      const primario = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--primary").trim().toLowerCase());
      expect(primario).toBe("#5cba90");
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);

      const barraInferior = page.getByRole("navigation", { name: "Secciones de la tienda, abajo" });
      const barraSuperior = page.getByRole("navigation", { name: "Secciones de la tienda", exact: true });
      if (ancho === 375) {
        await expect(barraInferior).toBeVisible();
        await expect(barraSuperior).toBeHidden();
      } else {
        await expect(barraSuperior).toBeVisible();
        await expect(barraInferior).toBeHidden();
      }
      const activa = ancho === 375 ? barraInferior : barraSuperior;
      for (const nombre of secciones) {
        await expect(activa.getByRole("link", { name: nombre })).toBeVisible();
      }
      await expect(activa.getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
      await page.screenshot({ path: `evidencia/tienda-${ancho}-inicio.png`, fullPage: true });

      for (const [nombre, ruta] of [["Categorías", "/tienda/categorias"], ["Carrito", "/tienda/carrito"], ["Mi pedido", "/tienda/pedido"]] as const) {
        await activa.getByRole("link", { name: nombre }).click();
        await expect(page).toHaveURL(new RegExp(`${ruta}$`));
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.getByRole("banner").getByText("Demo", { exact: true })).toBeVisible();
        await sinScrollHorizontal(page);
        if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      }
    });
  });
}
