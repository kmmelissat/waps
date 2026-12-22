import { createInterface } from "node:readline/promises";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import type { BaseLocal } from "@/datos/base-local";
import { crearConexion } from "@/datos/cliente";
import { reiniciarBase } from "@/datos/reiniciar-base";
import { anfitrionDeConfirmacion, confirmacionEsValida, motivoDeRechazoDeBaseRemota } from "@/dominio/base-remota";
import { cargarSemilla, imprimirUsuariosDePrueba, totalDeProductosDePrueba } from "./cargar-semilla";

function terminar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const urlBase = process.env["DATABASE_URL_NUBE"] ?? "";
if (urlBase === "") {
  terminar("Falta DATABASE_URL_NUBE. Ejemplo: DATABASE_URL_NUBE='postgres://usuario:clave@host/base?sslmode=require' npm run waps:nube");
}
const motivo = motivoDeRechazoDeBaseRemota(urlBase);
if (motivo !== null) {
  terminar(`Operación rechazada: ${motivo}.`);
}
if (!process.stdin.isTTY) {
  terminar("Operación rechazada: hace falta una terminal interactiva para confirmar.");
}

const url = new URL(urlBase);
const anfitrion = anfitrionDeConfirmacion(urlBase);
const nombreDeBase = decodeURIComponent(url.pathname.replace(/^\//, ""));
const { sql, db } = crearConexion(urlBase, 4);

try {
  console.log(`Base remota:  ${anfitrion} / ${nombreDeBase}`);
  console.log("Esta base es de DEMO. Voy a VACIAR todas las tablas de datos (se conservan las migraciones),");
  console.log(`aplicar las migraciones pendientes y cargar los datos inventados de "${configuracionTiendaCelulares.nombre}" con usuarios de clave pública.`);
  const lector = createInterface({ input: process.stdin, output: process.stdout });
  const respuesta = await lector.question(`Para continuar escribe el anfitrión (${anfitrion}): `);
  lector.close();
  if (!confirmacionEsValida(respuesta, urlBase)) {
    terminar("Confirmación incorrecta. No se hizo ningún cambio.");
  }

  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migraciones aplicadas.");
  await reiniciarBase(db as BaseLocal);
  console.log("Tablas de datos vaciadas.");
  await cargarSemilla(db, configuracionTiendaCelulares);
  console.log(`Datos cargados en ${nombreDeBase}: ${totalDeProductosDePrueba} productos de "${configuracionTiendaCelulares.nombre}".`);
  imprimirUsuariosDePrueba();
} finally {
  await sql.end();
}
