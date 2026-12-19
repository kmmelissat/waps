import { expect, test, type Page } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";
import { entrarComoDueno, reservarPedido } from "./ayudas-de-tienda";

const anchos = [375, 1280] as const;

async function abrirPedidoEnElPanel(panel: Page, codigo: string) {
  await panel.goto(`/pedidos?q=${codigo}`);
  await panel.locator('a[href^="/pedidos/"]:visible').first().click();
  await expect(panel.getByRole("heading", { level: 1 })).toContainText(codigo);
}

for (const ancho of anchos) {
  test(`recorrido completo a ${String(ancho)} px: el cliente compra, el panel avanza el pedido y el seguimiento lo refleja`, async ({ page, browser, baseURL }) => {
    await page.setViewportSize({ width: ancho, height: ancho === 375 ? 812 : 800 });
    const pasos = page.getByRole("list", { name: "Pasos del pedido" });
    const historial = page.getByRole("list", { name: "Historial del pedido" });

    const { codigo, direccion } = await reservarPedido(page, "Ana López");
    await page.getByRole("button", { name: "Confirmar pago de prueba" }).click();
    await expect(pasos.getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");

    await page.clock.install();
    await page.goto(direccion);
    await expect(pasos.getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
    await expect(historial.getByRole("listitem")).toHaveCount(2);

    const contextoDelPanel = await browser.newContext({ baseURL: baseURL ?? "", viewport: { width: 1280, height: 800 }, locale: "es-SV", timezoneId: "America/El_Salvador" });
    const panel = await contextoDelPanel.newPage();
    await entrarComoDueno(panel);
    await abrirPedidoEnElPanel(panel, codigo);
    await expect(panel.getByLabel("Historial del pedido")).toContainText("Pagado");

    await panel.getByRole("button", { name: "Preparar" }).click();
    await expect(panel.getByRole("button", { name: "Entregar" })).toBeVisible();

    await page.clock.runFor(16_000);
    await expect(pasos.getByRole("listitem").nth(2)).toHaveAttribute("aria-current", "step");
    await expect(pasos.getByRole("listitem").nth(1)).toContainText("Hecho");
    await expect(historial.getByRole("listitem")).toHaveCount(3);
    await sinScrollHorizontal(page);
    if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
    await page.screenshot({ path: `evidencia/recorrido-${String(ancho)}-preparado.png`, fullPage: true });

    await panel.getByRole("button", { name: "Entregar" }).click();
    await panel.getByRole("dialog").getByRole("button", { name: "Entregar" }).click();
    await expect(panel.getByLabel("Historial del pedido")).toContainText("Entregado");

    await page.clock.runFor(16_000);
    await expect(pasos.getByRole("listitem").nth(3)).toContainText("Hecho");
    await expect(pasos.getByRole("listitem").nth(2)).toContainText("Hecho");
    await expect(historial.getByRole("listitem")).toHaveCount(4);
    await expect(historial.getByRole("listitem").first()).toContainText("Entregado");
    await sinScrollHorizontal(page);
    if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
    await page.screenshot({ path: `evidencia/recorrido-${String(ancho)}-entregado.png`, fullPage: true });

    await contextoDelPanel.close();
  });
}
