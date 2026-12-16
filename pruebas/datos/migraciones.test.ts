import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import * as esquema from "@/datos/esquema";

interface ApiDeDrizzleKit {
  generateDrizzleJson: (esquema: Record<string, unknown>) => unknown;
  generateMigration: (anterior: unknown, actual: unknown) => Promise<string[]>;
}

const { generateDrizzleJson, generateMigration } = createRequire(import.meta.url)("drizzle-kit/api") as ApiDeDrizzleKit;

describe("migraciones", () => {
  it("el esquema en código coincide con la última migración generada", async () => {
    const instantanea: unknown = JSON.parse(readFileSync("drizzle/meta/0000_snapshot.json", "utf8"));
    const actual = generateDrizzleJson(esquema);
    const pendientes = await generateMigration(instantanea, actual);
    expect(pendientes, "Hay cambios en el esquema sin migración: ejecuta npm run db:generar").toEqual([]);
  });

  it("las migraciones no contienen parámetros sin resolver ($1, $2…)", () => {
    const sqlGenerado = readFileSync("drizzle/0000_modelo_inicial.sql", "utf8");
    expect(sqlGenerado).not.toMatch(/\$\d/);
  });
});
