import { expect, test, type Page } from "@playwright/test";
import writeExcelFile from "write-excel-file/node";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";

const anchos = [375, 1280] as const;

async function entrar(page: Page, correo: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Clave").fill("demo-1234");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();
}

async function libroDePrueba(): Promise<Buffer> {
  const encabezados = ["SKU", "Producto", "IMEI", "Condición", "Sucursal", "Costo", "Precio"].map((valor) => ({ value: valor, type: String }));
  const fila = ["TEL-1", "Teléfono Alfa", "350000000000119", "nuevo", "Las Cascadas", "410.00", "589.00"].map((valor) => ({ value: valor, type: String }));
  return Buffer.from(await writeExcelFile([{ sheet: "Equipos", data: [encabezados, fila] }]).toArrayBuffer());
}

const encabezadosDeCelulares = ["SKU", "Producto", "IMEI", "Condición", "Sucursal", "Marca", "Almacenamiento", "Color"];
const filaDeCelulares = ["TEL-1", "Teléfono Alfa", "350000000000119", "nuevo", "Las Cascadas", "Alfa", "128 GB", "Negro"];
const tipoXlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

async function libroConHojas(hojas: readonly { readonly nombre: string; readonly encabezados: readonly string[]; readonly fila: readonly string[] }[]): Promise<Buffer> {
  const celdas = (valores: readonly string[]) => valores.map((valor) => ({ value: valor, type: String }));
  const datos = hojas.map((hoja) => ({ sheet: hoja.nombre, data: [celdas(hoja.encabezados), celdas(hoja.fila)] }));
  return Buffer.from(await writeExcelFile(datos).toArrayBuffer());
}

for (const ancho of anchos) {
  test.describe(`carga desde Excel, paso 1, a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("el dueño ve el archivo, la plantilla y la guía según el ancho", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      await expect(page.getByRole("heading", { name: "Cargar inventario desde Excel" })).toBeVisible();
      await expect(page.getByRole("list", { name: "Pasos" }).getByRole("listitem")).toHaveText([/Archivo/, /Columnas/, /Revisión/, /Confirmar/]);
      await expect(page.getByRole("button", { name: "Elegir archivo" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Descargar plantilla" })).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) {
        expect(await objetivosTactilesPequenos(page)).toEqual([]);
        await expect(page.getByText("Suelta aquí tu archivo")).toBeHidden();
        await expect(page.getByRole("heading", { name: "Qué debe tener el archivo" })).toBeHidden();
        const boton = page.getByRole("button", { name: "Elegir archivo" });
        const caja = await boton.boundingBox();
        const contenedor = await boton.evaluate((el) => el.parentElement?.getBoundingClientRect().width ?? 0);
        expect(Math.abs((caja?.width ?? 0) - contenedor)).toBeLessThan(1);
      } else {
        await expect(page.getByText("Suelta aquí tu archivo")).toBeVisible();
        const guia = page.getByRole("heading", { name: "Qué debe tener el archivo" });
        await expect(guia).toBeVisible();
        const zona = await page.getByText("Suelta aquí tu archivo").boundingBox();
        const lateral = await guia.boundingBox();
        expect((lateral?.x ?? 0) > (zona?.x ?? 0) + (zona?.width ?? 0) - 1).toBe(true);
      }
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-1.png`, fullPage: true });
    });

    test("un archivo que no es .xlsx se rechaza con un aviso claro", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      await page.locator("input[type=file]").setInputFiles({ name: "notas.txt", mimeType: "text/plain", buffer: Buffer.from("hola") });
      await expect(page.locator("p[role=alert]")).toContainText("Solo se aceptan archivos .xlsx");
      await sinScrollHorizontal(page);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-1-error.png`, fullPage: true });
    });

    test("un .xlsx válido se lee y pasa al paso 2 con sus hojas", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      await page.locator("input[type=file]").setInputFiles({ name: "inventario.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: await libroDePrueba() });
      await expect(page.getByText("inventario.xlsx")).toBeVisible();
      await expect(page.getByRole("list", { name: "Hojas del archivo" })).toContainText("Equipos");
      await expect(page.getByRole("list", { name: "Pasos" }).getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.getByRole("button", { name: "Cambiar archivo" }).click();
      await expect(page.getByRole("button", { name: "Elegir archivo" })).toBeVisible();
    });

    test("paso 2: la hoja sin categoría y la columna sin emparejar bloquean Continuar hasta resolverlas", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const archivo = await libroConHojas([{ nombre: "Hoja1", encabezados: [...encabezadosDeCelulares, "Importe", "Notas"], fila: [...filaDeCelulares, "410.00", "589.00"] }]);
      await page.locator("input[type=file]").setInputFiles({ name: "inventario.xlsx", mimeType: tipoXlsx, buffer: archivo });
      const continuar = page.getByRole("button", { name: "Continuar" });
      await expect(continuar).toBeDisabled();
      await expect(page.getByText("o marca la que no quieras cargar")).toBeVisible();
      await sinScrollHorizontal(page);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-2-sin-categoria.png`, fullPage: true });
      await page.getByLabel("Categoría de la hoja Hoja1").selectOption({ label: "Celulares" });
      await expect(page.getByText("Falta emparejar: Costo")).toBeVisible();
      await expect(continuar).toBeDisabled();
      await page.getByLabel("Es la columna Importe de Hoja1").selectOption({ label: "Costo *" });
      await expect(page.getByText("Falta emparejar")).toBeHidden();
      await expect(page.getByText("Se ignorará")).toHaveCount(1);
      await expect(continuar).toBeEnabled();
      await expect(continuar).toHaveCSS("opacity", "1");
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-2.png`, fullPage: true });
      await continuar.click();
      await expect(page.getByText("La revisión de las filas llega en el siguiente paso.")).toBeVisible();
      await page.getByRole("button", { name: "Volver a las columnas" }).click();
      await expect(page.getByLabel("Es la columna Importe de Hoja1")).toHaveValue("costo");
    });

    test("paso 2: una hoja marcada como «No cargar» no bloquea y puede volver a cargarse", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const archivo = await libroConHojas([
        { nombre: "Equipos", encabezados: [...encabezadosDeCelulares, "Costo", "Precio"], fila: [...filaDeCelulares, "410.00", "589.00"] },
        { nombre: "Notas", encabezados: ["Texto"], fila: ["nada"] },
      ]);
      await page.locator("input[type=file]").setInputFiles({ name: "inventario.xlsx", mimeType: tipoXlsx, buffer: archivo });
      const continuar = page.getByRole("button", { name: "Continuar" });
      await expect(continuar).toBeDisabled();
      await page.getByLabel("Categoría de la hoja Notas").selectOption({ label: "No cargar esta hoja" });
      await expect(page.getByText("No se cargará")).toBeVisible();
      await expect(continuar).toBeEnabled();
      await page.getByLabel("Categoría de la hoja Notas").selectOption({ label: "Elige la categoría" });
      await expect(continuar).toBeDisabled();
    });

    test("la plantilla se descarga como .xlsx", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const descarga = page.waitForEvent("download");
      await page.getByRole("button", { name: "Descargar plantilla" }).click();
      expect((await descarga).suggestedFilename()).toBe("plantilla-de-carga.xlsx");
    });
  });
}

test("la sucursal no puede cargar inventario", async ({ page }) => {
  await entrar(page, "cascadas@ejemplo.test");
  await page.goto("/inventario/carga");
  await expect(page.getByText("Solo el dueño puede cargar inventario")).toBeVisible();
  await expect(page.locator("input[type=file]")).toHaveCount(0);
});

test("sin sesión se pide entrar", async ({ page }) => {
  await page.goto("/inventario/carga");
  await expect(page).toHaveURL(/\/login/);
});
