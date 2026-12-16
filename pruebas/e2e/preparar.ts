import { execFileSync } from "node:child_process";

export default function preparar(): void {
  execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/semilla.ts"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "postgres://comercio:comercio@localhost:5433/comercio_test" },
  });
}
