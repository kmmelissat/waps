import { afterAll, describe, expect, it } from "vitest";
import { conectarBasePrueba } from "../ayudas/base";

const { sql } = conectarBasePrueba(2);

afterAll(async () => {
  await sql.end();
});

describe("conexión de la aplicación", () => {
  it("apaga el JIT de Postgres en cada conexión", async () => {
    const [ajuste] = await sql`select current_setting('jit') as jit`;
    expect(ajuste?.jit).toBe("off");
  });
});
