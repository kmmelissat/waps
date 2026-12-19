import { expect, test, type Page } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";

const anchos = [375, 1280] as const;

async function agregarAlCarrito(page: Page, producto: RegExp, categoria: string) {
  await page.goto(`/tienda/categoria/${categoria}`);
  await page.getByRole("link", { name: producto }).click();
  await page.getByRole("button", { name: "Agregar al carrito" }).click();
  await expect(page.getByRole("status")).toContainText("Agregado al carrito");
}

async function irALaCompra(page: Page, conEntrega = false) {
  await page.goto("/tienda/carrito");
  if (conEntrega) {
    await page.getByLabel("Entrega local").check();
  }
  await page.getByRole("link", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/tienda\/compra$/);
  await expect(page.getByRole("heading", { level: 2, name: "Tus datos" })).toBeVisible();
}

async function entrarComoDueno(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill("dueno@ejemplo.test");
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

for (const ancho of anchos) {
  test.describe(`la compra a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    async function revisarPantalla(page: Page) {
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
    }

    test("comprar para recoger: tres pasos, reserva, pago de prueba, y el pedido aparece en el panel", async ({ page }) => {
      await agregarAlCarrito(page, /Cargador USB-C 20 W/, "accesorios");
      await irALaCompra(page);

      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByText("Escribe tu nombre")).toBeVisible();
      await expect(page.getByText("Revisa tu teléfono")).toBeVisible();
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/compra-${ancho}-paso-1.png`, fullPage: true });

      await page.getByLabel("Nombre").fill("Ana López");
      await page.getByLabel("Teléfono").fill("7744-9291");
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByRole("heading", { level: 2, name: "Dónde y cuándo" })).toBeVisible();
      await page.getByLabel("Las Cascadas").check();
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/compra-${ancho}-paso-2.png`, fullPage: true });

      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByRole("heading", { level: 2, name: "Revisa y reserva" })).toBeVisible();
      await expect(page.getByText("Demo: no se cobra nada.").first()).toBeVisible();
      await expect(page.getByText("Las Cascadas").first()).toBeVisible();
      await expect(page.getByTestId("total-de-la-compra")).toHaveText("$19.00");
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/compra-${ancho}-paso-3.png`, fullPage: true });

      await page.getByRole("button", { name: "Reservar mi pedido" }).click();
      await expect(page).toHaveURL(/\/tienda\/pedido\/P-[A-Z0-9]+\?t=[\w-]{40,}&nuevo=1$/);
      const codigo = /\/pedido\/(P-[A-Z0-9]+)/.exec(page.url())?.[1] ?? "";
      await expect(page.getByRole("heading", { level: 1, name: `Pedido ${codigo}` })).toBeVisible();
      await expect(page.getByText("Reservado", { exact: true }).first()).toBeVisible();
      await expect(page.getByText("Vence en 48 h")).toBeVisible();
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/compra-${ancho}-pago-de-prueba.png`, fullPage: true });

      await page.getByRole("button", { name: "Confirmar pago de prueba" }).click();
      await expect(page.getByText("¡Listo, Ana!")).toBeVisible();
      await expect(page.getByText("Pagado", { exact: true }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Confirmar pago de prueba" })).toHaveCount(0);
      await revisarPantalla(page);
      await page.screenshot({ path: `evidencia/compra-${ancho}-confirmacion.png`, fullPage: true });

      await page.goto("/tienda/carrito");
      await expect(page.getByText("Tu carrito está vacío")).toBeVisible();

      await entrarComoDueno(page);
      await page.goto(`/pedidos?q=${codigo}`);
      await expect(page.getByText(codigo).filter({ visible: true }).first()).toBeVisible();
      await expect(page.getByText("Ana López").filter({ visible: true }).first()).toBeVisible();
      await expect(page.getByText("Pagado").filter({ visible: true }).first()).toBeVisible();
    });

    test("entrega local: pide dirección, la guarda y se puede cancelar mientras no se pague", async ({ page }) => {
      await agregarAlCarrito(page, /Cargador USB-C 20 W/, "accesorios");
      await irALaCompra(page, true);
      await page.getByLabel("Nombre").fill("Luis Pérez");
      await page.getByLabel("Teléfono").fill("+503 7000 1234");
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByText("Escribe tu dirección")).toBeVisible();
      await page.getByLabel("Dirección").fill("Calle Los Pinos 12, Santa Tecla");
      await page.getByLabel("Referencia (opcional)").fill("Portón negro");
      await revisarPantalla(page);
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByText("Entrega local desde")).toBeVisible();
      await page.getByRole("button", { name: "Continuar" }).click();
      await expect(page.getByText("Calle Los Pinos 12, Santa Tecla").first()).toBeVisible();
      await page.getByRole("button", { name: "Reservar mi pedido" }).click();

      await expect(page.getByRole("heading", { level: 2, name: "Entrega local" })).toBeVisible();
      await expect(page.getByText("Preparando tu entrega")).toBeVisible();
      await expect(page.getByText(/Calle Los Pinos 12, Santa Tecla. Referencia: Portón negro/)).toBeVisible();
      await page.screenshot({ path: `evidencia/compra-${ancho}-entrega-local.png`, fullPage: true });

      await page.getByRole("button", { name: "Cancelar pedido" }).click();
      await page.getByRole("button", { name: "Sí, cancelar pedido" }).click();
      await expect(page.getByText("Este pedido se canceló")).toBeVisible();
      await expect(page.getByText("Cancelado", { exact: true }).first()).toBeVisible();
      await expect(page.getByRole("link", { name: "Hacer un pedido nuevo" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Confirmar pago de prueba" })).toHaveCount(0);
      await revisarPantalla(page);
    });

    test("un doble toque en Reservar crea un solo pedido", async ({ page }) => {
      const nombre = `Doble Toque ${String(Date.now())}`;
      await agregarAlCarrito(page, /Cargador USB-C 20 W/, "accesorios");
      await irALaCompra(page);
      await page.getByLabel("Nombre").fill(nombre);
      await page.getByLabel("Teléfono").fill("7744-9291");
      await page.getByRole("button", { name: "Continuar" }).click();
      await page.getByRole("button", { name: "Continuar" }).click();
      await page.getByRole("button", { name: "Reservar mi pedido" }).dblclick();
      await expect(page).toHaveURL(/\/tienda\/pedido\/P-/);

      await entrarComoDueno(page);
      await page.goto(`/pedidos?q=${encodeURIComponent(nombre)}`);
      await expect(page.getByText(nombre).filter({ visible: true })).toHaveCount(1);
    });

    test("el enlace del pedido no sirve sin su token ni con uno ajeno", async ({ page }) => {
      expect((await page.goto("/tienda/pedido/P-AAAAAA"))?.status()).toBe(404);
      expect((await page.goto(`/tienda/pedido/P-AAAAAA?t=${"x".repeat(43)}`))?.status()).toBe(404);
    });

    test("con un carrito que ya no sirve, la compra manda de vuelta al carrito", async ({ page }) => {
      await page.goto("/tienda/categoria/accesorios");
      await page.getByRole("link", { name: /Cargador USB-C 35 W/ }).click();
      await expect(page).toHaveURL(/\/tienda\/producto\/[0-9a-f-]{36}$/);
      const id = page.url().split("/").pop() ?? "";
      await page.evaluate((productoId) => {
        localStorage.setItem(
          "carrito-de-la-tienda",
          JSON.stringify({ version: 1, modalidad: "recoger", lineas: [{ productoId, nombre: "Cargador USB-C 35 W doble", cantidad: 50 }] }),
        );
      }, id);
      await page.goto("/tienda/compra");
      await expect(page.getByText("Algo de tu carrito cambió")).toBeVisible();
      await page.getByRole("link", { name: "Volver al carrito" }).click();
      await expect(page).toHaveURL(/\/tienda\/carrito$/);
    });
  });
}
