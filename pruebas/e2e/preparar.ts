import { execFileSync } from "node:child_process";
import { urlDeBaseDePrueba } from "../../src/config/base-de-prueba";
import { revisarBuild } from "./build-vigente";

export default function preparar(): void {
  const build = revisarBuild(process.cwd());
  if (!build.alDia) {
    throw new Error(build.motivo);
  }
  execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/semilla.ts"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: urlDeBaseDePrueba(process.env.BASE_DE_PRUEBA) },
  });
}
