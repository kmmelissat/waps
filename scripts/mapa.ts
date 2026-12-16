import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const carpetas = ["src/servidor/acciones", "src/datos/inventario", "src/datos/pedidos", "src/dominio"];
const destino = "docs/mapa-de-funciones.md";
const patron = /\/\*\* ([^·\n]+?) · ([^\n]+?) \*\/\s*\nexport (?:async )?(?:function|const) (\w+)/g;

interface Entrada {
  readonly area: string;
  readonly tarea: string;
  readonly nombre: string;
  readonly archivo: string;
}

const entradas: Entrada[] = [];
for (const carpeta of carpetas) {
  for (const archivo of readdirSync(carpeta).filter((nombre) => nombre.endsWith(".ts")).sort()) {
    const ruta = path.posix.join(carpeta, archivo);
    const contenido = readFileSync(ruta, "utf8");
    for (const coincidencia of contenido.matchAll(patron)) {
      const [, area, tarea, nombre] = coincidencia;
      if (area !== undefined && tarea !== undefined && nombre !== undefined) {
        entradas.push({ area, tarea, nombre, archivo: ruta });
      }
    }
  }
}

entradas.sort((a, b) => a.area.localeCompare(b.area, "es") || a.tarea.localeCompare(b.tarea, "es"));

const lineas = [
  "# Mapa de funciones",
  "",
  "Generado con `npm run mapa` a partir de las líneas `/** Área · Tarea */` del código. No se edita a mano.",
  "",
];
for (const area of [...new Set(entradas.map((e) => e.area))]) {
  lineas.push(`## ${area}`, "", "| Lo que hace la persona | Función | Archivo |", "|---|---|---|");
  for (const entrada of entradas.filter((e) => e.area === area)) {
    lineas.push(`| ${entrada.tarea} | \`${entrada.nombre}\` | [${entrada.archivo}](../${entrada.archivo}) |`);
  }
  lineas.push("");
}
const generado = `${lineas.join("\n")}\n`;

if (process.argv.includes("--verificar")) {
  const actual = existsSync(destino) ? readFileSync(destino, "utf8") : "";
  if (actual !== generado) {
    console.error(`${destino} está desactualizado. Ejecuta: npm run mapa`);
    process.exitCode = 1;
  } else {
    console.log("Mapa de funciones al día.");
  }
} else {
  writeFileSync(destino, generado);
  console.log(`Mapa escrito en ${destino} con ${entradas.length} funciones.`);
}
