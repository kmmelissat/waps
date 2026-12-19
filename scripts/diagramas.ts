import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  efectoDePedidoEnReservas,
  estadoDePedidoSinPagar,
  estadoDePedidoVencido,
  estadosDeCarga,
  estadosDeEntrega,
  estadosDePedido,
} from "@/config/estados";
import { aMermaid } from "@/dominio/maquina-estados";

const destino = "docs/diagrama-de-estados.md";
const verbosDeReserva = { liberar: "libera las reservas del pedido", consumir: "consume las reservas y da salida al inventario" };
const efectosEnReservas = Object.entries(efectoDePedidoEnReservas).map(
  ([estado, efecto]) => `- Al pasar a \`${estado}\`: ${verbosDeReserva[efecto]}, en la misma transacción.`,
);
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
  "Reservas: se crean con el pedido.",
  ...efectosEnReservas,
  `- Un pedido en \`${estadoDePedidoSinPagar}\` que pasa el plazo de pago (\`reservas.horasParaPagar\`, 48 h por defecto) pasa a \`${estadoDePedidoVencido}\` y libera su stock.`,
  "",
  "## Entregas",
  "",
  "```mermaid",
  aMermaid(estadosDeEntrega),
  "```",
  "",
  "## Cargas iniciales desde Excel",
  "",
  "```mermaid",
  aMermaid(estadosDeCarga),
  "```",
  "",
  "Una carga `borrador` se revisa y se confirma una sola vez: confirmar la pasa a `aplicada` en la misma transacción que guarda el inventario.",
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
