import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as esquema from "@/datos/esquema";

interface ApiDeDrizzleKit {
  generateDrizzleJson: (esquema: Record<string, unknown>) => unknown;
  generateMigration: (anterior: unknown, actual: unknown) => Promise<string[]>;
}

const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)("drizzle-kit/api") as ApiDeDrizzleKit;

function archivosDe(carpeta: string, terminacion: string): string[] {
  return readdirSync(carpeta)
    .filter((nombre) => nombre.endsWith(terminacion))
    .sort()
    .map((nombre) => `${carpeta}/${nombre}`);
}

describe("migraciones", () => {
  it("el esquema en código coincide con la última migración generada", async () => {
    const ultimaInstantanea = archivosDe("drizzle/meta", "_snapshot.json").at(-1);
    expect(ultimaInstantanea).toBeDefined();
    const instantanea: unknown = JSON.parse(readFileSync(ultimaInstantanea ?? "", "utf8"));
    const actual = generateDrizzleJson(esquema);
    const pendientes = await generateMigration(instantanea, actual);
    expect(pendientes, "Hay cambios en el esquema sin migración: ejecuta npm run db:generar").toEqual([]);
  });

  it("ninguna migración ni instantánea contiene parámetros sin resolver ($1, $2…)", () => {
    const archivos = [...archivosDe("drizzle", ".sql"), ...archivosDe("drizzle/meta", "_snapshot.json")];
    expect(archivos.length).toBeGreaterThan(0);
    for (const archivo of archivos) {
      expect(readFileSync(archivo, "utf8"), `${archivo} tiene $n: usa valoresPermitidos (sql.raw) en el esquema, no un arreglo en CHECK ... in`).not.toMatch(
        /\$\d/,
      );
    }
  });

  it("generar el esquema desde cero no produce parámetros sin resolver", async () => {
    const sentencias = await generateMigration(generateDrizzleJson({}), generateDrizzleJson(esquema));
    expect(sentencias.length).toBeGreaterThan(0);
    expect(sentencias.join("\n")).not.toMatch(/\$\d/);
  });
});
