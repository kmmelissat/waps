import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { revisarBuild } from "../e2e/build-vigente";

function proyecto(): { readonly raiz: string; readonly fuente: (nombre: string, segundos: number) => string; readonly build: (segundos: number | null) => void } {
  const raiz = mkdtempSync(path.join(tmpdir(), "build-vigente-"));
  mkdirSync(path.join(raiz, "src", "app"), { recursive: true });
  mkdirSync(path.join(raiz, ".next"), { recursive: true });
  return {
    raiz,
    fuente(nombre, segundos) {
      const ruta = path.join(raiz, "src", "app", nombre);
      writeFileSync(ruta, "x");
      utimesSync(ruta, segundos, segundos);
      return path.posix.join("src", "app", nombre);
    },
    build(segundos) {
      if (segundos === null) return;
      const ruta = path.join(raiz, ".next", "BUILD_ID");
      writeFileSync(ruta, "id");
      utimesSync(ruta, segundos, segundos);
    },
  };
}

describe("el build que prueba Playwright", () => {
  it("está al día cuando es más nuevo que todo el código", () => {
    const p = proyecto();
    p.fuente("a.ts", 1000);
    p.build(2000);
    expect(revisarBuild(p.raiz)).toEqual({ alDia: true });
  });

  it("está viejo cuando un archivo del código es más nuevo, y dice cuál", () => {
    const p = proyecto();
    p.fuente("a.ts", 1000);
    const nuevo = p.fuente("b.ts", 3000);
    p.build(2000);
    expect(revisarBuild(p.raiz)).toEqual({ alDia: false, motivo: expect.stringContaining(nuevo) as string });
  });

  it("pide compilar cuando no hay build", () => {
    const p = proyecto();
    p.fuente("a.ts", 1000);
    p.build(null);
    const resultado = revisarBuild(p.raiz);
    expect(resultado.alDia).toBe(false);
    expect(!resultado.alDia && resultado.motivo).toContain("npm run build");
  });

  it("el mensaje siempre dice cómo arreglarlo", () => {
    const p = proyecto();
    p.fuente("a.ts", 3000);
    p.build(2000);
    const resultado = revisarBuild(p.raiz);
    expect(!resultado.alDia && resultado.motivo).toContain("npm run build");
  });
});
