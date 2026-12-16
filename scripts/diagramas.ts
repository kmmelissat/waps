import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { aMermaid } from "@/dominio/maquina-estados";

const destino = "docs/diagrama-de-estados.md";
const generado = [
  "# Diagramas de estados",
  "",
  "Generado con `npm run diagramas` desde `src/config/estados.ts`. Ningún cambio de estado fuera de estos diagramas es posible.",
  "",
  "## Pedidos",
  "",
  "```mermaid",
  aMermaid(estadosDePedido),
  "```",
  "",
  "## Entregas",
  "",
  "```mermaid",
  aMermaid(estadosDeEntrega),
  "```",
  "",
].join("\n");

if (process.argv.includes("--verificar")) {
  const actual = existsSync(destino) ? readFileSync(destino, "utf8") : "";
  if (actual !== generado) {
    console.error(`${destino} está desactualizado. Ejecuta: npm run diagramas`);
    process.exitCode = 1;
  } else {
    console.log("Diagramas de estados al día.");
  }
} else {
  writeFileSync(destino, generado);
  console.log(`Diagramas escritos en ${destino}`);
}
