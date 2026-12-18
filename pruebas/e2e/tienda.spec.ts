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

    test("el inicio muestra la portada de la configuración, las categorías y cuatro productos de hoy", async ({ page }) => {
      await page.goto("/tienda");
      await expect(page.getByRole("heading", { level: 1, name: "Tu próximo celular, sin vueltas." })).toBeVisible();
      const categorias = page.getByRole("list", { name: "Categorías" });
      await expect(categorias.getByRole("link", { name: /Celulares/ })).toBeVisible();
      expect(await categorias.getByRole("link").count()).toBeGreaterThanOrEqual(6);
      const destacados = page.getByRole("list", { name: "Disponible hoy" }).getByRole("listitem");
      await expect(destacados).toHaveCount(4);
      for (const tarjeta of await destacados.all()) {
        await expect(tarjeta).toContainText(/\$\d/);
        await expect(tarjeta).toContainText("Disponible hoy");
      }
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/tienda-${ancho}-inicio-catalogo.png`, fullPage: true });
      await page.getByRole("link", { name: "Ver categorías" }).click();
      await expect(page).toHaveURL(/\/tienda\/categorias$/);
    });

    test("una categoría solo muestra lo suyo, filtra de verdad por sucursal y carga de 12 en 12", async ({ page }) => {
      await page.goto("/tienda/categorias");
      await page.getByRole("link", { name: /Celulares/ }).click();
      await expect(page).toHaveURL(/\/tienda\/categoria\/equipos$/);
      await expect(page.getByRole("heading", { level: 1, name: "Celulares" })).toBeVisible();
      await expect(page.getByText("10 productos")).toBeVisible();
      const productos = page.getByRole("list", { name: "Productos" }).getByRole("listitem");
      await expect(productos).toHaveCount(10);
      await expect(productos.filter({ hasText: "iPhone 16 128 GB" })).toHaveCount(1);
      await expect(productos.filter({ hasText: "AirPods" })).toHaveCount(0);
      for (const tarjeta of await productos.all()) {
        await expect(tarjeta.getByRole("img", { name: /^Foto pendiente de / })).toBeVisible();
      }
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/tienda-${ancho}-categoria.png`, fullPage: true });

      await page.getByLabel("Sucursal").selectOption({ label: "Santa Tecla" });
      await page.getByRole("button", { name: "Aplicar" }).click();
      await expect(page).toHaveURL(/sucursal=/);
      await expect(productos.filter({ hasText: "iPhone 16 128 GB" })).toContainText("En otra sucursal");
      await expect(productos.filter({ hasText: "Hoy en tu sucursal" }).first()).toBeVisible();

      await page.getByLabel("Solo disponible hoy").check();
      await page.getByRole("button", { name: "Aplicar" }).click();
      await expect(page).toHaveURL(/hoy=1/);
      await expect(productos.filter({ hasText: "iPhone 16 128 GB" })).toHaveCount(0);
      expect(await productos.count()).toBeGreaterThan(0);
      expect(await productos.count()).toBeLessThan(10);
      await expect(page.getByText("En otra sucursal")).toHaveCount(0);
      await page.screenshot({ path: `evidencia/tienda-${ancho}-categoria-filtrada.png`, fullPage: true });

      await page.goto("/tienda/categoria/accesorios");
      await expect(productos).toHaveCount(12);
      await page.getByRole("button", { name: "Ver más" }).click();
      await expect(productos).toHaveCount(19);
      await expect(page.getByRole("button", { name: "Ver más" })).toHaveCount(0);
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
    });

    test("una categoría que no existe responde 404", async ({ page }) => {
      const respuesta = await page.goto("/tienda/categoria/no_existe");
      expect(respuesta?.status()).toBe(404);
    });

    test("la ficha muestra precio, datos, disponibilidad por sucursal y WhatsApp, y no revela el IMEI", async ({ page }) => {
      await page.goto("/tienda/categoria/equipos");
      await page.getByRole("link", { name: /iPhone 16 128 GB/ }).click();
      await expect(page).toHaveURL(/\/tienda\/producto\/[0-9a-f-]{36}$/);
      await expect(page.getByRole("heading", { level: 1, name: "iPhone 16 128 GB" })).toBeVisible();
      await expect(page.getByText("$799.00").first()).toBeVisible();
      await expect(page.getByRole("img", { name: "Foto pendiente de iPhone 16 128 GB" })).toBeVisible();

      const datos = page.getByRole("list", { name: "Datos del producto" });
      await expect(datos).toContainText("Marca");
      await expect(datos).toContainText("Apple");
      await expect(datos).toContainText("128 GB");
      await expect(datos).toContainText("Ultramarino");

      const sucursales = page.getByRole("list", { name: "Dónde lo recoges" });
      await expect(sucursales.getByRole("listitem")).toHaveCount(5);
      await expect(sucursales.getByRole("listitem").filter({ hasText: "Santa Tecla" })).toContainText("Agotado");
      await expect(sucursales.getByRole("listitem").filter({ hasText: "Las Cascadas" })).toContainText("Hoy");
      await expect(page.locator("body")).not.toContainText(/IMEI/i);

      const whatsapp = page.getByRole("link", { name: "Preguntar por WhatsApp" });
      await expect(whatsapp).toHaveAttribute("href", /^https:\/\/wa\.me\/50377449291\?text=.*iPhone%2016%20128%20GB/);
      await expect(page.getByRole("link", { name: "Celulares" }).first()).toHaveAttribute("href", "/tienda/categoria/equipos");

      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/tienda-${ancho}-producto.png`, fullPage: true });
    });

    test("el carrito: agregar desde la ficha, cambiar cantidad, elegir cómo lo recibes, recordarlo y quitar", async ({ page }) => {
      await page.goto("/tienda/categoria/accesorios");
      await page.getByRole("link", { name: /Cargador USB-C 20 W/ }).click();
      await page.getByRole("button", { name: "Agregar al carrito" }).click();
      await expect(page.getByRole("status")).toContainText("Agregado al carrito");
      const navegacion = page.getByRole("navigation", { name: ancho === 375 ? "Secciones de la tienda, abajo" : "Secciones de la tienda", exact: true });
      await expect(navegacion.getByRole("link", { name: /Carrito/ })).toContainText("1");

      await page.getByRole("link", { name: "Ver carrito" }).click();
      await expect(page).toHaveURL(/\/tienda\/carrito$/);
      const lineas = page.getByRole("list", { name: "Productos del carrito" }).getByRole("listitem");
      await expect(lineas).toHaveCount(1);
      await expect(lineas.first()).toContainText("Cargador USB-C 20 W");
      await expect(lineas.first()).toContainText("$19.00");
      await expect(page.getByText("Total", { exact: true })).toBeVisible();

      await page.getByRole("button", { name: "Aumentar cantidad de Cargador USB-C 20 W" }).click();
      await expect(lineas.first()).toContainText("$38.00");
      await expect(page.getByTestId("total")).toHaveText("$38.00");
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/tienda-${ancho}-carrito.png`, fullPage: true });

      await expect(page.getByLabel("Recoger en sucursal")).toBeChecked();
      await page.getByLabel("Entrega local").check();
      await page.reload();
      await expect(page.getByLabel("Entrega local")).toBeChecked();
      await expect(lineas.first()).toContainText("$38.00");

      await page.getByRole("link", { name: "Continuar" }).click();
      await expect(page).toHaveURL(/\/tienda\/compra$/);
      await page.goBack();
      await page.getByRole("button", { name: /^Quitar/ }).click();
      await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
      await expect(page.getByRole("link", { name: "Ver categorías" })).toBeVisible();
      await expect(navegacion.getByRole("link", { name: /Carrito/ })).not.toContainText("1");
    });

    test("un equipo se agrega de a uno y no se duplica", async ({ page }) => {
      await page.goto("/tienda/categoria/equipos");
      await page.getByRole("link", { name: /iPhone 16 128 GB/ }).click();
      await page.getByRole("button", { name: "Agregar al carrito" }).click();
      await expect(page.getByRole("button", { name: "Ya está en tu carrito" })).toBeDisabled();
      await page.goto("/tienda/carrito");
      const lineas = page.getByRole("list", { name: "Productos del carrito" }).getByRole("listitem");
      await expect(lineas).toHaveCount(1);
      await expect(lineas.first()).toContainText("$799.00");
      await expect(lineas.first().getByRole("button", { name: /Aumentar cantidad/ })).toHaveCount(0);
    });

    test("avisa cuando ya no hay, cuando el precio cambió y cuando un producto ya no está a la venta", async ({ page }) => {
      await page.goto("/tienda/categoria/accesorios");
      await page.getByRole("link", { name: /Cargador USB-C 35 W/ }).click();
      await expect(page).toHaveURL(/\/tienda\/producto\/[0-9a-f-]{36}$/);
      const id = page.url().split("/").pop() ?? "";
      await page.goto("/tienda");
      await page.evaluate((idDelProducto) => {
        localStorage.setItem(
          "carrito-de-la-tienda",
          JSON.stringify({
            version: 1,
            modalidad: "recoger",
            lineas: [
              { productoId: idDelProducto, nombre: "Cargador USB-C 35 W doble", cantidad: 50, precioVisto: 100 },
              { productoId: "6f1d3c1e-0000-4000-8000-000000000000", nombre: "Producto retirado", cantidad: 1 },
            ],
          }),
        );
      }, id);
      await page.goto("/tienda/carrito");
      const lineas = page.getByRole("list", { name: "Productos del carrito" }).getByRole("listitem");
      await expect(lineas).toHaveCount(2);
      await expect(lineas.first()).toContainText("Ya no hay");
      await expect(lineas.first()).toContainText("El precio cambió");
      await expect(lineas.first()).toContainText("$1.00");
      await expect(lineas.nth(1)).toContainText("Ya no está a la venta");
      await expect(page.getByRole("button", { name: "Continuar" })).toBeDisabled();
      await page.screenshot({ path: `evidencia/tienda-${ancho}-carrito-avisos.png`, fullPage: true });

      await page.getByRole("button", { name: "Entendido" }).click();
      await expect(lineas.first()).not.toContainText("El precio cambió");
      await page.getByRole("button", { name: "Quitar Producto retirado" }).click();
      await expect(lineas).toHaveCount(1);
      await page.getByRole("button", { name: /^Disminuir cantidad de Cargador USB-C 35 W/ }).click();
      await expect(lineas.first()).toContainText("Ya no hay");
    });

    test("un producto que no existe o un id inválido responden 404", async ({ page }) => {
      expect((await page.goto("/tienda/producto/6f1d3c1e-0000-4000-8000-000000000000"))?.status()).toBe(404);
      expect((await page.goto("/tienda/producto/no-es-un-id"))?.status()).toBe(404);
    });
  });
}
