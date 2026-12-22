import { spawnSync } from "node:child_process";
import { urlDeBaseDePrueba } from "../src/config/base-de-prueba";

const urlPrueba = urlDeBaseDePrueba(process.env.BASE_DE_PRUEBA);

interface Paso {
  readonly nombre: string;
  readonly comando: string;
  readonly args: readonly string[];
  readonly soloAdvierte?: boolean;
}

const pasos: Paso[] = [
  { nombre: "Postgres local", comando: "npm", args: ["run", "db:up", "--silent"] },
  { nombre: "Migraciones en la base de pruebas", comando: "npm", args: ["run", "db:migrar:test", "--silent"] },
  { nombre: "Tipos (tsc estricto)", comando: "npm", args: ["run", "typecheck", "--silent"] },
  { nombre: "Lint (capas y reglas)", comando: "npm", args: ["run", "lint", "--silent"] },
  { nombre: "Pruebas (unitarias, propiedades, concurrencia)", comando: "npm", args: ["run", "test", "--silent"] },
  { nombre: "Mapa de funciones al día", comando: "npm", args: ["run", "mapa:verificar", "--silent"] },
  { nombre: "Diagramas de estados al día", comando: "npm", args: ["run", "diagramas:verificar", "--silent"] },
  { nombre: "Compilación de la app", comando: "npm", args: ["run", "build", "--silent"] },
  { nombre: "Navegador de pruebas", comando: "npm", args: ["run", "e2e:instalar", "--silent"] },
  { nombre: "Playwright con capturas", comando: "npm", args: ["run", "e2e", "--silent"] },
  { nombre: "Tiempos contra la línea base", comando: "npm", args: ["run", "tiempos", "--silent"], soloAdvierte: true },
];

const resultados: string[] = [];
let fallo = false;

for (const paso of pasos) {
  console.log(`\n▶ ${paso.nombre}`);
  const ejecucion = spawnSync(paso.comando, [...paso.args], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: urlPrueba },
  });
  const bien = ejecucion.status === 0;
  resultados.push(`${bien ? "✔" : paso.soloAdvierte ? "⚠" : "✘"} ${paso.nombre}`);
  if (!bien && !paso.soloAdvierte) {
    fallo = true;
    break;
  }
}

console.log(`\n── Resumen de check ──\n${resultados.join("\n")}`);
console.log(fallo ? "\ncheck FALLÓ" : "\ncheck OK");
process.exitCode = fallo ? 1 : 0;
