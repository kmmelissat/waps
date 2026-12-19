import { expect, type Page } from "@playwright/test";

export async function sinScrollHorizontal(page: Page): Promise<void> {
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

export async function objetivosTactilesPequenos(page: Page): Promise<string[]> {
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
