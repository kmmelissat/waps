import { expect, test, type Page } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";

const anchos = [375, 1280] as const;

async function entrar(page: Page, correo: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

async function revisarPantalla(page: Page, ancho: number, nombre: string): Promise<void> {
  await sinScrollHorizontal(page);
  if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
  await page.screenshot({ path: `evidencia/entregas-${ancho}-${nombre}.png`, fullPage: true });
}

for (const ancho of anchos) {
  test.describe(`entregas a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("de agregar la entrega a entregarla, con su enlace de seguimiento", async ({ page }) => {
      const direccion = `Residencial Las Palmas, pasaje 4, casa ${ancho}, portón negro junto a la tienda de la esquina`;

      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/entregas");
      await expect(page.getByRole("heading", { name: "Entregas", level: 1 })).toBeVisible();
      await page.getByText("Agregar entrega a un pedido").click();
      const formulario = page.getByRole("form", { name: "Agregar entrega a un pedido" });
      const preparado = await formulario.getByRole("combobox").locator("option", { hasText: "Preparado" }).first().getAttribute("value");
      await formulario.getByRole("combobox").selectOption(preparado ?? "");
      await formulario.getByLabel("Dirección").fill(direccion);
      await formulario.getByRole("button", { name: "Agregar entrega" }).click();

      const tarjeta = page.getByRole("article").filter({ hasText: direccion });
      await expect(tarjeta).toContainText("Sin asignar");
      await tarjeta.getByRole("combobox").selectOption({ label: "Repartidor Ejemplo" });
      await tarjeta.getByRole("button", { name: "Asignar" }).click();
      await expect(tarjeta).toContainText("Asignada");
      const enlace = await tarjeta.getByRole("link", { name: "Ver seguimiento" }).getAttribute("href");
      expect(enlace).toMatch(/^\/entregas\/seguimiento\/[\w-]{43}$/);
      await revisarPantalla(page, ancho, "tienda");

      await entrar(page, "reparto@ejemplo.test");
      const navegacion = page.getByRole("navigation", { name: "Secciones" }).filter({ visible: true });
      await expect(navegacion.getByRole("link")).toHaveCount(1);
      await navegacion.getByRole("link", { name: "Entregas" }).click();
      await expect(tarjeta).toBeVisible();
      await expect(tarjeta.getByRole("combobox")).toHaveCount(0);
      await expect(tarjeta.getByRole("link", { name: "Ver seguimiento" })).toHaveCount(0);
      await tarjeta.getByRole("button", { name: "Salir a entregar" }).click();
      await expect(tarjeta).toContainText("En camino");
      await revisarPantalla(page, ancho, "repartidor");

      await page.context().clearCookies();
      await page.goto(enlace ?? "");
      await expect(page.getByRole("heading", { name: "En camino", level: 1 })).toBeVisible();
      await expect(page.getByText("Lo lleva Repartidor", { exact: false })).toBeVisible();
      await expect(page.getByText(direccion)).toHaveCount(0);
      await revisarPantalla(page, ancho, "seguimiento");

      await entrar(page, "reparto@ejemplo.test");
      await page.goto("/entregas");
      await tarjeta.getByRole("button", { name: "Marcar entregada" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
      await expect(tarjeta).toHaveCount(0);
      await page.getByRole("link", { name: "Terminadas" }).click();
      const terminada = page.getByRole("article").filter({ hasText: "Entregada" }).first();
      await expect(terminada).toContainText("Pedido entregado");
      await sinScrollHorizontal(page);
    });

    test("un enlace de seguimiento inventado no muestra nada", async ({ page }) => {
      await page.goto(`/entregas/seguimiento/${"x".repeat(43)}`);
      await expect(page.getByRole("heading", { name: "En camino" })).toHaveCount(0);
      await expect(page.getByText("Historial")).toHaveCount(0);
    });
  });
}
