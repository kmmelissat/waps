import { spawn, spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import writeExcelFile from "write-excel-file/node";
import { leerEntorno } from "@/config/entorno";
import { exigirBaseLocal } from "@/datos/base-local";
import { contrasenaDePrueba, usuariosDePrueba } from "./datos-de-prueba";

const tipoXlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function imeiDeDemo(numero: number): string {
  const cuerpo = `35${String(numero).padStart(12, "0")}`;
  let suma = 0;
  for (let posicion = 0; posicion < cuerpo.length; posicion += 1) {
    const digito = Number(cuerpo[cuerpo.length - 1 - posicion]);
    const doble = posicion % 2 === 0 ? digito * 2 : digito;
    suma += doble > 9 ? doble - 9 : doble;
  }
  return `${cuerpo}${(10 - (suma % 10)) % 10}`;
}

async function libroDeDemo(ancho: number): Promise<Buffer> {
  const base = 700_000_000 + ancho * 10;
  const encabezados = ["SKU", "Producto", "IMEI", "Condición", "Sucursal", "Marca", "Almacenamiento", "Color", "Costo", "Precio"];
  const filas = [
    ["DEMO-1", "Teléfono demo 1", imeiDeDemo(base), "nuevo", "Las Cascadas", "Alfa", "128 GB", "Negro", "410.00", "589.00"],
    ["DEMO-2", "Teléfono demo 2", imeiDeDemo(base + 1), "nuevo", "Las Cascadas", "Alfa", "128 GB", "Azul", "410.00", "589.00"],
    ["DEMO-3", "Teléfono demo 3", "123", "nuevo", "Las Cascadas", "Alfa", "128 GB", "Negro", "410.00", "589.00"],
    ...[3, 4, 5, 6, 7].map((n) => [`DEMO-${n + 1}`, `Teléfono demo ${n + 1}`, imeiDeDemo(base + n), "nuevo", n % 2 === 0 ? "Las Cascadas" : "Santa Tecla", "Alfa", "128 GB", n % 2 === 0 ? "Negro" : "Azul", "410.00", "589.00"]),
  ];
  const celdas = (valores: readonly string[]) => valores.map((valor) => ({ value: valor, type: String }));
  const libro = await writeExcelFile([{ sheet: "Equipos", data: [celdas(encabezados), ...filas.map(celdas)] }]).toArrayBuffer();
  return Buffer.from(libro);
}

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
    await pagina.getByRole("heading", { name: "Resumen" }).waitFor();
    await pagina.screenshot({ path: `evidencia/demo/${persona.rol}.png`, fullPage: true });
    await contexto.close();
  }
  const dueno = usuariosDePrueba.find((persona) => persona.rol === "dueno");
  if (dueno === undefined) {
    throw new Error("Falta el usuario dueño en los datos de prueba");
  }
  for (const ancho of [375, 1280] as const) {
    const contexto = await navegador.newContext({ viewport: { width: ancho, height: ancho === 375 ? 812 : 800 }, deviceScaleFactor: 2, locale: "es-SV" });
    const pagina = await contexto.newPage();
    await pagina.goto(`${direccion}/login`);
    await pagina.getByLabel("Correo").fill(dueno.correo);
    await pagina.getByLabel("Clave").fill(contrasenaDePrueba);
    await pagina.getByRole("button", { name: "Entrar" }).click();
    await pagina.getByRole("heading", { name: "Resumen" }).waitFor();
    await pagina.goto(`${direccion}/inventario/carga`);
    await pagina.locator("input[type=file]").setInputFiles({ name: "inventario-demo.xlsx", mimeType: tipoXlsx, buffer: await libroDeDemo(ancho) });
    await pagina.getByRole("button", { name: "Continuar" }).click();
    await pagina.getByRole("button", { name: /^Guardar \d+ filas?$/ }).waitFor();
    await pagina.screenshot({ path: `evidencia/demo/carga-revision-${ancho}.png`, fullPage: true });
    await pagina.getByRole("button", { name: /^Guardar \d+ filas?$/ }).click();
    await pagina.getByRole("alertdialog").getByRole("button", { name: "Guardar" }).click();
    await pagina.getByRole("heading", { name: /^Se guardó/ }).waitFor();
    await pagina.screenshot({ path: `evidencia/demo/carga-resultado-${ancho}.png`, fullPage: true });
    for (const ruta of ["entregas", "quiebres"]) {
      await pagina.goto(`${direccion}/${ruta}`);
      await pagina.getByRole("heading", { level: 1 }).waitFor();
      await pagina.screenshot({ path: `evidencia/demo/${ruta}-${ancho}.png`, fullPage: true });
    }
    await contexto.close();
  }
  const repartidor = usuariosDePrueba.find((persona) => persona.rol === "repartidor");
  if (repartidor === undefined) {
    throw new Error("Falta el usuario repartidor en los datos de prueba");
  }
  const contextoDelRepartidor = await navegador.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, locale: "es-SV" });
  const paginaDelRepartidor = await contextoDelRepartidor.newPage();
  await paginaDelRepartidor.goto(`${direccion}/login`);
  await paginaDelRepartidor.getByLabel("Correo").fill(repartidor.correo);
  await paginaDelRepartidor.getByLabel("Clave").fill(contrasenaDePrueba);
  await paginaDelRepartidor.getByRole("button", { name: "Entrar" }).click();
  await paginaDelRepartidor.goto(`${direccion}/entregas`);
  await paginaDelRepartidor.getByRole("heading", { level: 1 }).waitFor();
  await paginaDelRepartidor.screenshot({ path: "evidencia/demo/entregas-repartidor-375.png", fullPage: true });
  await contextoDelRepartidor.close();
  await navegador.close();
  console.log("Capturas guardadas.");
}

console.log(`\nApp lista en ${direccion} (Ctrl+C para detener). Usuarios de prueba:`);
for (const persona of usuariosDePrueba) {
  console.log(`  ${persona.rol.padEnd(10)} ${persona.correo}  clave: ${contrasenaDePrueba}`);
}
await new Promise(() => undefined);
