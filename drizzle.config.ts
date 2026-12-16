import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/datos/esquema.ts",
  out: "./drizzle",
  dbCredentials: { url: "postgres://comercio:comercio@localhost:5433/comercio_dev" },
});
