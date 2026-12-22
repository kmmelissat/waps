import { expect, test } from "@playwright/test";
import { objetivosTactilesPequenos, sinScrollHorizontal } from "./ayudas-de-pantalla";
import { encabezadosDeEquipos, entrar, filaDeEquipo, imeiValido, libroConHojas, tipoXlsx } from "./ayudas-de-carga";

const anchos = [375, 1280] as const;

for (const ancho of anchos) {
  test.describe(`carga desde Excel, vista previa, resumen y búsqueda, a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 } });

    test("paso 2 muestra las primeras 5 filas al lado de las columnas solo en computadora; paso 3 resume y busca", async ({ page }) => {
      await entrar(page, "dueno@ejemplo.test");
      await page.goto("/inventario/carga");
      const filas = Array.from({ length: 7 }, (_, indice) => filaDeEquipo(indice + 500));
      const archivo = await libroConHojas([{ nombre: "Equipos", encabezados: encabezadosDeEquipos, filas }]);
      await page.locator("input[type=file]").setInputFiles({ name: "inventario.xlsx", mimeType: tipoXlsx, buffer: archivo });

      const previa = page.getByRole("region", { name: "Vista previa de Equipos" });
      if (ancho === 375) {
        await expect(page.getByRole("list", { name: "Columnas de Equipos" })).toBeVisible();
        await expect(previa).toBeHidden();
        expect(await objetivosTactilesPequenos(page)).toEqual([]);
      } else {
        await expect(previa.getByRole("listitem")).toHaveCount(5);
        await expect(previa).toContainText("Fila 6");
        await expect(previa).not.toContainText("Fila 7");
        const columnas = await page.getByRole("list", { name: "Columnas de Equipos" }).boundingBox();
        const lateral = await previa.boundingBox();
        expect((lateral?.x ?? 0) >= (columnas?.x ?? 0) + (columnas?.width ?? 0)).toBe(true);
      }
      await sinScrollHorizontal(page);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-2-vista-previa.png`, fullPage: true });

      await page.getByRole("button", { name: "Continuar" }).click();
      const resumen = page.getByRole("region", { name: "Resumen por sucursal y producto" });
      await expect(resumen).toContainText("7 equipos · 0 unidades · $2,870.00 al costo");
      await resumen.getByText("Ver 7 productos").click();
      await expect(resumen.getByRole("list", { name: "Productos de Las Cascadas" }).getByRole("listitem")).toHaveCount(7);
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await page.screenshot({ path: `evidencia/carga-excel-${ancho}-paso-3-resumen.png`, fullPage: true });

      const lista = page.getByRole("list", { name: "Filas revisadas" });
      const caja = page.getByRole("searchbox", { name: "Buscar por IMEI, SKU o nombre" });
      for (const texto of [imeiValido(503), "tel-503", "telefono 503"]) {
        await caja.fill(texto);
        await page.getByRole("button", { name: "Buscar" }).click();
        await expect(page.getByText(`1 fila coincide con «${texto}»`)).toBeVisible();
        await expect(lista.getByText(/^Fila \d+$/)).toHaveText(["Fila 5"]);
      }
      await caja.fill("no existe");
      await page.getByRole("button", { name: "Buscar" }).click();
      await expect(page.getByText("Ninguna fila coincide con la búsqueda y el filtro.")).toBeVisible();
      await sinScrollHorizontal(page);
      if (ancho === 375) expect(await objetivosTactilesPequenos(page)).toEqual([]);
      await caja.fill("");
      await expect(lista.getByText(/^Fila \d+$/)).toHaveCount(7);
    });
  });
}
