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

interface HojaDePrueba {
  readonly nombre: string;
  readonly encabezados: readonly string[];
  readonly fila?: readonly string[];
  readonly filas?: readonly (readonly string[])[];
}

async function libroConHojas(hojas: readonly HojaDePrueba[]): Promise<Buffer> {
  const celdas = (valores: readonly string[]) => valores.map((valor) => ({ value: valor, type: String }));
  const datos = hojas.map((hoja) => ({ sheet: hoja.nombre, data: [celdas(hoja.encabezados), ...(hoja.filas ?? [hoja.fila ?? []]).map(celdas)] }));
  return Buffer.from(await writeExcelFile(datos).toArrayBuffer());
}

function imeiValido(numero: number): string {
  const cuerpo = `35${String(numero).padStart(12, "0")}`;
  let suma = 0;
  for (let posicion = 0; posicion < cuerpo.length; posicion += 1) {
    const digito = Number(cuerpo[cuerpo.length - 1 - posicion]);
    const doble = posicion % 2 === 0 ? digito * 2 : digito;
    suma += doble > 9 ? doble - 9 : doble;
  }
  return `${cuerpo}${(10 - (suma % 10)) % 10}`;
}

function filaDeEquipo(numero: number, sucursal = "Las Cascadas", imei = imeiValido(numero)): string[] {
  return [`TEL-${numero}`, `Teléfono ${numero}`, imei, "nuevo", sucursal, "Alfa", "128 GB", "Negro", "410.00", "589.00"];
}

const encabezadosDeEquipos = [...encabezadosDeCelulares, "Costo", "Precio"];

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
      await expect(page.getByText("Entran", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Volver a las columnas" }).click();
      await expect(page.getByLabel("Es la columna Importe de Hoja1")).toHaveValue("costo");
    });

    test("paso 3: el resumen suma todo el archivo, las sucursales se aceptan y los errores se descargan", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const archivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas: [filaDeEquipo(1), filaDeEquipo(2, "Las Cascadas", "123"), filaDeEquipo(3, "Las Cascada")] }]);
      await page.locator("input[type=file]").setInputFiles({ name: "inventario.xlsx", mimeType: tipoXlsx, buffer: archivo });
      await page.getByRole("button", { name: "Continuar" }).click();
      const desglose = page.getByRole("list", { name: "Desglose de las filas" });
      await expect(desglose).toContainText("1 listas para guardar");
      await expect(desglose).toContainText("1 con error");
      await expect(desglose).toContainText("1 por confirmar");
      await expect(page.getByText("Se creará 1 producto nuevo")).toBeVisible();
      const porConfirmar = page.getByRole("list", { name: "Sucursales por confirmar" });
      await expect(porConfirmar).toContainText("Las Cascada");
      await expect(page.getByRole("list", { name: "Filas revisadas" }).getByText("Fila 3")).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-3.png`, fullPage: true });
      await page.getByRole("button", { name: "Errores (1)" }).click();
      await expect(page.getByRole("list", { name: "Filas revisadas" }).getByRole("listitem").filter({ hasText: "Fila 3" })).toHaveCount(1);
      await expect(page.getByRole("list", { name: "Filas revisadas" })).not.toContainText("Fila 2");
      const descarga = page.waitForEvent("download");
      await page.getByRole("button", { name: "Descargar errores" }).click();
      expect((await descarga).suggestedFilename()).toBe("inventario-errores.xlsx");
      await page.getByRole("button", { name: "Aceptar «Las Cascadas»" }).click();
      await expect(page.getByRole("list", { name: "Sucursales por confirmar" })).toBeHidden();
      await expect(desglose).toContainText("2 listas para guardar");
      await expect(page.getByText("Se crearán 2 productos nuevos")).toBeVisible();
      await expect(desglose).toContainText("0 con aviso");
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-3-aceptada.png`, fullPage: true });
    });

    test("paso 3: el detalle muestra 20 filas y «Ver más» trae el resto", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const filas = Array.from({ length: 25 }, (_, indice) => filaDeEquipo(indice + 10));
      const archivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas }]);
      await page.locator("input[type=file]").setInputFiles({ name: "inventario.xlsx", mimeType: tipoXlsx, buffer: archivo });
      await page.getByRole("button", { name: "Continuar" }).click();
      const lista = page.getByRole("list", { name: "Filas revisadas" });
      await expect(page.getByRole("button", { name: "Todas (25)" })).toBeVisible();
      await expect(lista.getByText(/^Fila \d+$/)).toHaveCount(20);
      await page.getByRole("button", { name: /Ver más/ }).click();
      await expect(lista.getByText(/^Fila \d+$/)).toHaveCount(25);
      await expect(page.getByRole("button", { name: /Ver más/ })).toBeHidden();
      await sinScrollHorizontal(page);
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
