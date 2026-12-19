import { expect, test, type Page } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";

const anchos = [375, 1280] as const;
const telefono = "7744-9291";

async function reservarPedido(page: Page, nombre: string): Promise<{ readonly codigo: string; readonly direccion: string }> {
  await page.goto("/tienda/categoria/accesorios");
  await page.getByRole("link", { name: /Cargador USB-C 20 W/ }).click();
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await expect(page.getByRole("status")).toContainText("Agregado al carrito");
  await page.goto("/tienda/carrito");
  await page.getByRole("link", { name: "Continuar" }).click();
  await page.getByLabel("Nombre").fill(nombre);
  await page.getByLabel("Teléfono").fill(telefono);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Las Cascadas").check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Reservar mi pedido" }).click();
  await expect(page).toHaveURL(/\/tienda\/pedido\/P-[A-Z0-9]+\?t=[\w-]{40,}&nuevo=1$/);
  const direccion = new URL(page.url()).pathname + new URL(page.url()).search.replace("&nuevo=1", "");
  return { codigo: /\/pedido\/(P-[A-Z0-9]+)/.exec(page.url())?.[1] ?? "", direccion };
}

for (const ancho of anchos) {
  test.describe(`el seguimiento del pedido a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    async function revisarPantalla(page: Page) {
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
    }

    test("la línea de pasos avanza con el pago y el historial lo registra", async ({ page }) => {
      await reservarPedido(page, "Ana López");
      const pasos = page.getByRole("list", { name: "Pasos del pedido" });
      await expect(pasos.getByRole("listitem")).toHaveCount(4);
      await expect(pasos.getByRole("listitem").nth(0)).toHaveAttribute("aria-current", "step");
      await expect(pasos.getByRole("listitem").nth(1)).not.toHaveAttribute("aria-current", "step");
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/seguimiento-${ancho}-reservado.png`, fullPage: true });

      await page.getByRole("button", { name: "Confirmar pago de prueba" }).click();
      await expect(pasos.getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
      await expect(pasos.getByRole("listitem").nth(0)).toContainText("Hecho");
      const historial = page.getByRole("list", { name: "Historial del pedido" });
      await expect(historial.getByRole("listitem")).toHaveCount(2);
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/seguimiento-${ancho}-pagado.png`, fullPage: true });
    });

    test("un pedido cancelado no muestra la línea de pasos", async ({ page }) => {
      await reservarPedido(page, "Luis Pérez");
      await page.getByRole("button", { name: "Cancelar pedido" }).click();
      await page.getByRole("button", { name: "Sí, cancelar pedido" }).click();
      await expect(page.getByText("Este pedido se canceló")).toBeVisible();
      await expect(page.getByRole("list", { name: "Pasos del pedido" })).toHaveCount(0);
    });

    test("Mi pedido recuerda el último pedido y lo encuentra con código y teléfono", async ({ page }) => {
      const { codigo, direccion } = await reservarPedido(page, "Ana López");

      await page.goto("/tienda/pedido");
      await expect(page.getByRole("heading", { level: 1, name: "Mi pedido" })).toBeVisible();
      await expect(page.getByRole("complementary", { name: "Tu último pedido" })).toContainText(codigo);
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/seguimiento-${ancho}-mi-pedido.png`, fullPage: true });
      await page.getByRole("link", { name: `Abrir ${codigo}` }).click();
      await expect(page).toHaveURL(new RegExp(`/tienda/pedido/${codigo}\\?t=`));

      await page.evaluate(() => { window.localStorage.clear(); });
      await page.goto("/tienda/pedido");
      await expect(page.getByRole("complementary", { name: "Tu último pedido" })).toHaveCount(0);

      await page.getByLabel("Código del pedido").fill(codigo);
      await page.getByLabel("Teléfono con el que compraste").fill("7000-0000");
      await page.getByRole("button", { name: "Ver mi pedido" }).click();
      await expect(page.getByRole("form", { name: "Buscar mi pedido" }).getByRole("alert")).toHaveText("No encontramos ese pedido");
      await revisarPantalla(page);

      await page.getByLabel("Código del pedido").fill(codigo.toLowerCase());
      await page.getByLabel("Teléfono con el que compraste").fill(`+503 ${telefono}`);
      await page.getByRole("button", { name: "Ver mi pedido" }).click();
      await expect(page).toHaveURL(new RegExp(`/tienda/pedido/${codigo}\\?t=`));
      await expect(page.getByRole("heading", { level: 1, name: `Pedido ${codigo}` })).toBeVisible();
      expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(direccion);
    });

    test("pide los dos datos antes de buscar", async ({ page }) => {
      await page.goto("/tienda/pedido");
      await page.getByRole("button", { name: "Ver mi pedido" }).click();
      await expect(page.getByRole("form", { name: "Buscar mi pedido" }).getByRole("alert")).toHaveText("Escribe tu código y tu teléfono");
    });

    test("la pantalla se actualiza sola cuando el pedido cambia en otra pestaña", async ({ page, context }) => {
      const { direccion } = await reservarPedido(page, "Ana López");
      await page.clock.install();
      await page.goto(direccion);
      const pasos = page.getByRole("list", { name: "Pasos del pedido" });
      await expect(pasos.getByRole("listitem").nth(0)).toHaveAttribute("aria-current", "step");

      const otra = await context.newPage();
      await otra.goto(direccion);
      await otra.getByRole("button", { name: "Confirmar pago de prueba" }).click();
      await expect(otra.getByRole("list", { name: "Pasos del pedido" }).getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
      await otra.close();

      await page.clock.runFor(16_000);
      await expect(pasos.getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
    });
  });
}
