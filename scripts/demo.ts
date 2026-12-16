import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { leerEntorno } from "@/config/entorno";
import { exigirBaseLocal } from "@/datos/base-local";
import { contrasenaDePrueba, usuariosDePrueba } from "./datos-de-prueba";

const puerto = 3000;
const direccion = `http://localhost:${puerto}`;
const conCapturas = !process.argv.includes("--sin-capturas");

exigirBaseLocal(leerEntorno().DATABASE_URL);

function correr(titulo: string, args: readonly string[]) {
  console.log(`\n▶ ${titulo}`);
  const resultado = spawnSync("npm", ["run", ...args, "--silent"], { stdio: "inherit" });
  if (resultado.status !== 0) {
    throw new Error(`Falló: ${titulo}`);
  }
}

correr("Postgres local", ["db:up"]);
correr("Migraciones en la base de desarrollo", ["db:migrar"]);
correr("Datos de prueba (reemplaza lo que haya en la base de desarrollo)", ["semilla"]);

console.log(`\n▶ Levantando la app en ${direccion}`);
const servidor = spawn("npx", ["next", "dev", "-p", String(puerto)], { stdio: ["ignore", "inherit", "inherit"] });
const detener = () => {
  servidor.kill("SIGTERM");
};
process.on("SIGINT", () => {
  detener();
  process.exit(0);
});
process.on("exit", detener);

async function esperarServidor() {
  for (let intento = 0; intento < 90; intento += 1) {
    const responde = await fetch(`${direccion}/login`).then(
      (respuesta) => respuesta.ok,
      () => false,
    );
    if (responde) return;
    await new Promise((resolver) => setTimeout(resolver, 1000));
  }
  throw new Error("La app no respondió a tiempo");
}
await esperarServidor();

if (conCapturas) {
  console.log("\n▶ Recorriendo la app con cada rol y guardando capturas en evidencia/demo/");
  mkdirSync("evidencia/demo", { recursive: true });
  const navegador = await chromium.launch();
  for (const persona of usuariosDePrueba) {
    const contexto = await navegador.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, locale: "es-SV" });
    const pagina = await contexto.newPage();
    await pagina.goto(`${direccion}/login`);
    await pagina.getByLabel("Correo").fill(persona.correo);
    await pagina.getByLabel("Clave").fill(contrasenaDePrueba);
    await pagina.getByRole("button", { name: "Entrar" }).click();
    await pagina.getByRole("heading", { name: "Existencias" }).waitFor();
    await pagina.screenshot({ path: `evidencia/demo/${persona.rol}.png`, fullPage: true });
    await contexto.close();
  }
  await navegador.close();
  console.log("Capturas guardadas.");
}

console.log(`\nApp lista en ${direccion} (Ctrl+C para detener). Usuarios de prueba:`);
for (const persona of usuariosDePrueba) {
  console.log(`  ${persona.rol.padEnd(10)} ${persona.correo}  clave: ${contrasenaDePrueba}`);
}
await new Promise(() => undefined);
