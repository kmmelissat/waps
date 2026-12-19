import { execFileSync } from "node:child_process";
import { revisarBuild } from "./build-vigente";

export default function preparar(): void {
  const build = revisarBuild(process.cwd());
  if (!build.alDia) {
    throw new Error(build.motivo);
  }
  execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/semilla.ts"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: "postgres://comercio:comercio@localhost:5433/comercio_test" },
  });
}
