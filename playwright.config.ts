import { defineConfig } from "@playwright/test";

const urlBaseDePrueba = "postgres://comercio:comercio@localhost:5433/comercio_test";

export default defineConfig({
  testDir: "pruebas/e2e",
  testMatch: "**/*.spec.ts",
  globalSetup: "./pruebas/e2e/preparar.ts",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  outputDir: "test-results",
  use: {
    baseURL: "http://localhost:3100",
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    hasTouch: true,
    locale: "es-SV",
    timezoneId: "America/El_Salvador",
  },
  webServer: {
    command: "npx next start -p 3100",
    url: "http://localhost:3100/login",
    reuseExistingServer: false,
    timeout: 60_000,
    env: { DATABASE_URL: urlBaseDePrueba, AUTH_SECRET: "secreto-de-pruebas-e2e-solo-local" },
  },
});
