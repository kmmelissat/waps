import { expect, type Page } from "@playwright/test";

const telefonoDeCompra = "7744-9291";

export async function reservarPedido(page: Page, nombre: string): Promise<{ readonly codigo: string; readonly direccion: string }> {
  await page.goto("/tienda/categoria/accesorios");
  await page.getByRole("link", { name: /Cargador USB-C 20 W/ }).click();
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await expect(page.getByRole("status")).toContainText("Agregado al carrito");
  await page.goto("/tienda/carrito");
  await page.getByRole("link", { name: "Continuar" }).click();
  await page.getByLabel("Nombre").fill(nombre);
  await page.getByLabel("Teléfono").fill(telefonoDeCompra);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Las Cascadas").check();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Reservar mi pedido" }).click();
  await expect(page).toHaveURL(/\/tienda\/pedido\/P-[A-Z0-9]+\?t=[\w-]{40,}&nuevo=1$/);
  const url = new URL(page.url());
  return { codigo: /\/pedido\/(P-[A-Z0-9]+)/.exec(url.pathname)?.[1] ?? "", direccion: url.pathname + url.search.replace("&nuevo=1", "") };
}

export async function entrarComoDueno(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill("dueno@ejemplo.test");
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}
