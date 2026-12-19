import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { contraste } from "@/dominio/marca";

const modulo = "src/app/_componentes/paleta.ts";
const patronDeColorFijo = /#[0-9a-fA-F]{6}\b|\[#[0-9a-fA-F]{3,8}\]/;

function archivosDeLaApp(): string[] {
  return readdirSync("src/app", { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile() && /\.tsx?$/.test(entrada.name))
    .map((entrada) => path.posix.join(entrada.parentPath.split(path.sep).join("/"), entrada.name));
}

describe("colores escritos en el código", () => {
  it("solo el módulo de la paleta escribe colores #hex; las pantallas usan sus nombres", () => {
    const conColor = archivosDeLaApp().filter((archivo) => archivo !== modulo && patronDeColorFijo.test(readFileSync(archivo, "utf8")));
    expect(conColor).toEqual([]);
  });

  it("cada par de fondo y texto de la paleta tiene contraste AA (4,5 a 1)", () => {
    const parejas = [...readFileSync(modulo, "utf8").matchAll(/bg-\[(#[0-9a-fA-F]{6})\][^"]*?text-\[(#[0-9a-fA-F]{6})\]/g)];
    expect(parejas.length).toBeGreaterThan(10);
    const flojas = parejas.filter(([, fondo, texto]) => contraste(fondo ?? "", texto ?? "") < 4.5).map(([completa]) => completa);
    expect(flojas).toEqual([]);
  });
});
