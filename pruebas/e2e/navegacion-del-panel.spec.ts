import { expect, test } from "@playwright/test";
import { sinScrollHorizontal } from "./ayudas-de-pantalla";

const secciones = ["Resumen", "Inventario", "Pedidos", "Entregas", "Quiebres", "Agente"];

for (const ancho of [375, 1280] as const) {
  test.describe(`navegación del dueño a ${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: 812 } });

    test("las seis secciones caben, no se pisan y se pueden tocar", async ({ page }) => {
      await page.goto("/login");
      await page.getByLabel("Correo").fill("dueno@ejemplo.test");
      await page.getByLabel("Clave").fill("demo-1234");
      await page.getByRole("button", { name: "Entrar" }).click();
      await expect(page.getByRole("heading", { name: "Resumen" })).toBeVisible();

      const navegacion = page.getByRole("navigation", { name: "Secciones" }).filter({ visible: true });
      await expect(navegacion.getByRole("link")).toHaveCount(secciones.length);
      await sinScrollHorizontal(page);

      const cajas = await navegacion.getByRole("link").evaluateAll((enlaces) =>
        enlaces.map((enlace) => {
          const caja = enlace.getBoundingClientRect();
          const rango = document.createRange();
          rango.selectNodeContents(enlace.lastChild ?? enlace);
          return { nombre: enlace.textContent.trim(), x: caja.x, ancho: caja.width, alto: caja.height, texto: rango.getBoundingClientRect().width };
        }),
      );
      expect(cajas.map((caja) => caja.nombre)).toEqual(secciones);
      for (const caja of cajas) {
        expect(caja.alto, `${caja.nombre} mide ${caja.alto} px de alto`).toBeGreaterThanOrEqual(44);
        expect(caja.ancho, `${caja.nombre} mide ${caja.ancho} px de ancho`).toBeGreaterThanOrEqual(44);
        if (ancho === 375) {
          expect(caja.texto, `la etiqueta de ${caja.nombre} no cabe en su pestaña`).toBeLessThanOrEqual(caja.ancho);
        }
      }
      for (let i = 1; i < cajas.length; i += 1) {
        const anterior = cajas[i - 1];
        const actual = cajas[i];
        if (anterior !== undefined && actual !== undefined && ancho === 375) {
          expect(actual.x).toBeGreaterThanOrEqual(anterior.x + anterior.ancho - 0.5);
        }
      }
    });
  });
}
