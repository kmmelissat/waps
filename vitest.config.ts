import path from "node:path";
import { defineConfig } from "vitest/config";
import { urlDeBaseDePrueba } from "./src/config/base-de-prueba";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "pruebas/ayudas/server-only-vacio.ts"),
    },
  },
  test: {
    include: ["pruebas/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    env: { DATABASE_URL: urlDeBaseDePrueba(process.env.BASE_DE_PRUEBA) },
  },
});
