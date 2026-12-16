import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const clave = "demo-1234";
const tiempos: Record<string, number> = {};

async function entrar(page: Page, correo: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Clave").fill(clave);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test.afterAll(() => {
  mkdirSync("evidencia", { recursive: true });
  writeFileSync("evidencia/tiempos-ui.json", `${JSON.stringify(tiempos, null, 2)}\n`);
});

test("la pantalla de acceso carga rápido y se ve bien en celular", async ({ page }) => {
  const inicio = Date.now();
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Comercio" })).toBeVisible();
  tiempos["ui.carga_login_ms"] = Date.now() - inicio;
  await page.screenshot({ path: "evidencia/humo-1-acceso.png", fullPage: true });
});

test("el dueño entra y ve las existencias de todas las sucursales", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill("dueno@ejemplo.test");
  await page.getByLabel("Clave").fill(clave);
  const inicio = Date.now();
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Existencias" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Existencias por sucursal" }).getByRole("listitem").first()).toBeVisible();
  tiempos["ui.entrar_y_ver_existencias_ms"] = Date.now() - inicio;
  const lista = page.getByRole("list", { name: "Existencias por sucursal" });
  await expect(lista).toContainText("Sucursal Centro");
  await expect(lista).toContainText("Sucursal Norte");
  await page.screenshot({ path: "evidencia/humo-2-dueno.png" });
});

test("la sucursal solo ve sus propias existencias", async ({ page }) => {
  await entrar(page, "centro@ejemplo.test");
  const lista = page.getByRole("list", { name: "Existencias por sucursal" });
  await expect(lista).toContainText("Sucursal Centro");
  await expect(lista).not.toContainText("Sucursal Norte");
  await page.screenshot({ path: "evidencia/humo-3-sucursal.png" });
});

test("el repartidor no tiene acceso al inventario", async ({ page }) => {
  await entrar(page, "reparto@ejemplo.test");
  await expect(page.getByText("Tu rol no tiene acceso al inventario.")).toBeVisible();
  await page.screenshot({ path: "evidencia/humo-4-repartidor.png" });
});

test("una clave incorrecta muestra un aviso y no entra", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill("dueno@ejemplo.test");
  await page.getByLabel("Clave").fill("incorrecta");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Correo o clave incorrectos" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("sin sesión, el panel redirige al acceso y se puede salir", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await entrar(page, "dueno@ejemplo.test");
  await expect(page.getByRole("heading", { name: "Existencias" })).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL(/\/login$/);
});
