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
  await expect(page.getByRole("heading", { name: "Entra a tu panel" })).toBeVisible();
  tiempos["ui.carga_login_ms"] = Date.now() - inicio;
  await page.screenshot({ path: "evidencia/humo-1-acceso.png", fullPage: true });
});

test("el dueño entra y ve el resumen y las existencias de todas las sucursales", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill("dueno@ejemplo.test");
  await page.getByLabel("Clave").fill(clave);
  const inicio = Date.now();
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  const lista = page.getByRole("list", { name: "Unidades por sucursal" });
  await expect(lista.getByRole("listitem").first()).toBeVisible();
  tiempos["ui.entrar_y_ver_existencias_ms"] = Date.now() - inicio;
  await expect(page.getByText("Valor en inventario")).toBeVisible();
  await expect(page.getByText("Unidades disponibles", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Qué hacer hoy" })).toBeVisible();
  await expect(page.getByText(/frente al 1–\d+ /)).toBeVisible();
  await expect(lista).toContainText("Las Cascadas");
  await expect(lista).toContainText("Ahuachapán");
  await page.screenshot({ path: "evidencia/humo-2-dueno.png" });
  await page.getByRole("link", { name: "Inventario" }).last().click();
  await expect(page.getByRole("heading", { name: "Inventario" })).toBeVisible();
  const selector = page.getByRole("combobox", { name: "Sucursal" });
  await expect(selector.locator("option")).toHaveCount(6);
  await selector.selectOption({ label: "Las Cascadas" });
  await expect(page.getByText(/productos en Las Cascadas/)).toBeVisible();
  await selector.selectOption("todas");
  await page.getByRole("list", { name: "Existencias por producto" }).getByRole("button").first().click();
  await expect(page.getByRole("list", { name: /^Desglose de/ })).toContainText("Santa Tecla");
  await page.getByRole("button", { name: "Agotados" }).click();
  await expect(page.getByText(/\d+ productos?/)).toBeVisible();
});

test("la sucursal solo ve sus propias existencias", async ({ page }) => {
  await entrar(page, "cascadas@ejemplo.test");
  await page.getByRole("link", { name: "Inventario" }).last().click();
  await expect(page.getByRole("heading", { name: "Inventario" })).toBeVisible();
  await expect(page.getByText(/productos en Las Cascadas/)).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(page.getByText("Santa Tecla")).toHaveCount(0);
  await expect(page.getByText("San Miguel")).toHaveCount(0);
  await page.screenshot({ path: "evidencia/humo-3-sucursal.png" });
});

test("el repartidor no tiene acceso al inventario", async ({ page }) => {
  await entrar(page, "reparto@ejemplo.test");
  await expect(page.getByText("Tu rol no tiene acceso al panel.")).toBeVisible();
  await page.screenshot({ path: "evidencia/humo-4-repartidor.png" });
});

test("la sucursal ve solo los pedidos de la suya y no puede abrir uno ajeno", async ({ page, browser }) => {
  const contextoDelDueno = await browser.newContext({ baseURL: "http://localhost:3100", viewport: { width: 1280, height: 800 }, locale: "es-SV" });
  const dueno = await contextoDelDueno.newPage();
  await entrar(dueno, "dueno@ejemplo.test");
  await expect(dueno.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await dueno.goto("/pedidos");
  const idDeSantaTecla = await dueno.getByRole("combobox").locator("option", { hasText: "Santa Tecla" }).getAttribute("value");
  await dueno.goto(`/pedidos?sucursal=${idDeSantaTecla}`);
  const ajeno = await dueno.getByRole("table", { name: "Pedidos" }).getByRole("link").first().getAttribute("href");
  await contextoDelDueno.close();
  expect(ajeno).toMatch(/^\/pedidos\/[0-9a-f-]{36}$/);

  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, "cascadas@ejemplo.test");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await page.goto("/pedidos");
  await expect(page.getByRole("heading", { name: "Pedidos" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Pedidos" }).getByRole("link").first()).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(0);
  await expect(page.getByText("Santa Tecla")).toHaveCount(0);
  await expect(page.getByText("San Miguel")).toHaveCount(0);
  await page.goto(ajeno ?? "");
  await expect(page.getByRole("heading", { name: "Pedido no encontrado" })).toBeVisible();
});

test("los pedidos muestran el producto y se buscan por cliente o código", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, "dueno@ejemplo.test");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await page.goto("/pedidos");
  const tabla = page.getByRole("table", { name: "Pedidos" });
  await expect(tabla).not.toContainText("línea");
  await expect(page.getByText("Solo lectura", { exact: false })).toHaveCount(0);
  const primera = tabla.getByRole("row").nth(1);
  const codigo = (await primera.getByRole("link").first().innerText()).trim();
  const buscador = page.getByRole("searchbox", { name: "Buscar por cliente o código" });
  await buscador.fill(codigo);
  await expect(page).toHaveURL(/q=/);
  await expect(tabla.getByRole("row")).toHaveCount(2);
  await buscador.fill("zzzz sin coincidencia");
  await expect(page.getByText(/Nada coincide con/)).toBeVisible();
  await page.getByRole("link", { name: "Quitar búsqueda" }).click();
  await expect(tabla.getByRole("row").nth(2)).toBeVisible();
});

async function abrirPrimerPedidoPorPagar(page: Page) {
  await page.goto("/pedidos?estado=por-pagar");
  await page.locator('a[href^="/pedidos/"]:visible').first().click();
  await expect(page.getByRole("button", { name: "Marcar pagado" })).toBeVisible();
}

test("la sucursal lleva un pedido de pagado a entregado y no puede cancelarlo una vez pagado", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, "cascadas@ejemplo.test");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await abrirPrimerPedidoPorPagar(page);
  await expect(page.getByRole("button", { name: "Cancelar pedido" })).toBeVisible();

  await page.getByRole("button", { name: "Marcar pagado" }).click();
  const hoja = page.getByRole("dialog");
  await expect(hoja).toContainText("Pago simulado");
  await hoja.getByRole("button", { name: "Marcar pagado" }).click();
  await expect(page.getByRole("button", { name: "Preparar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancelar pedido" })).toHaveCount(0);
  await expect(page.getByText("Solo el dueño puede cancelar un pedido pagado o preparado.")).toBeVisible();

  await page.getByRole("button", { name: "Preparar" }).click();
  await expect(page.getByRole("button", { name: "Entregar" })).toBeVisible();
  await page.getByRole("button", { name: "Entregar" }).click();
  await expect(page.getByRole("dialog")).toContainText("El stock reservado se descuenta del inventario.");
  await page.getByRole("dialog").getByRole("button", { name: "Entregar" }).click();
  await expect(page.getByLabel("Historial del pedido")).toContainText("Entregado");
  await expect(page.getByRole("region", { name: "Acciones del pedido" })).toHaveCount(0);
});

test("el dueño cancela un pedido pagado solo con motivo y el motivo queda en el historial", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await entrar(page, "dueno@ejemplo.test");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await abrirPrimerPedidoPorPagar(page);
  await page.getByRole("button", { name: "Marcar pagado" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Marcar pagado" }).click();
  await expect(page.getByRole("button", { name: "Preparar" })).toBeVisible();

  await page.getByRole("button", { name: "Cancelar pedido" }).click();
  const hoja = page.getByRole("dialog");
  await expect(hoja).toContainText("El demo no maneja devoluciones de dinero");
  const confirmar = hoja.getByRole("button", { name: "Cancelar pedido" });
  await expect(confirmar).toBeDisabled();
  const alto = (await confirmar.boundingBox())?.height ?? 0;
  expect(alto).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: "evidencia/responsivo-375-hoja-cancelar.png" });
  await hoja.getByLabel("Motivo").fill("El cliente pidió otro color");
  await expect(confirmar).toBeEnabled();
  await confirmar.click();
  await expect(page.getByLabel("Historial del pedido")).toContainText("Motivo: El cliente pidió otro color");
  await expect(page.getByRole("button", { name: "Preparar" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("cancelar un pedido sin pagar pide confirmación y el motivo es opcional", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await entrar(page, "dueno@ejemplo.test");
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await abrirPrimerPedidoPorPagar(page);
  await page.getByRole("button", { name: "Cancelar pedido" }).click();
  const hoja = page.getByRole("dialog");
  await expect(hoja).toContainText("Se liberan las unidades reservadas.");
  await expect(hoja).not.toContainText("devoluciones");
  await hoja.getByRole("button", { name: "Cancelar pedido" }).click();
  await expect(page.getByLabel("Historial del pedido")).toContainText("Cancelado");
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
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});
