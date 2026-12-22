import { createInterface } from "node:readline/promises";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { sql as consulta } from "drizzle-orm";
import { configuracionDemoEnLaNube } from "@/config/demo-en-la-nube";
import { crearConexion } from "@/datos/cliente";
import { anfitrionDeConfirmacion, confirmacionEsValida, motivoDeRechazoDeBaseRemota } from "@/dominio/base-remota";
import { cargarSemilla, imprimirUsuariosDePrueba, totalDeProductosDePrueba } from "./cargar-semilla";

function terminar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const urlBase = process.env["DATABASE_URL_NUBE"] ?? "";
if (urlBase === "") {
  terminar("Falta DATABASE_URL_NUBE. Ejemplo: DATABASE_URL_NUBE='postgres://usuario:clave@host/base?sslmode=require' npm run demo:nube");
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
  const [tablas] = await db.execute<{ total: number }>(consulta`select count(*)::int as total from pg_tables where schemaname in ('public', 'drizzle')`);
  if (tablas === undefined || tablas.total > 0) {
    terminar(`Operación rechazada: la base "${nombreDeBase}" no está vacía (${String(tablas?.total)} tablas). Este script solo carga bases nuevas y nunca borra nada. Crea una base vacía.`);
  }

  console.log(`Base remota:  ${anfitrion} / ${nombreDeBase}`);
  console.log("Esta base está vacía. Voy a aplicar las migraciones y cargar datos de demostración inventados");
  console.log(`del comercio ficticio "${configuracionDemoEnLaNube.nombre}", con usuarios de clave pública. No se borra nada.`);
  const lector = createInterface({ input: process.stdin, output: process.stdout });
  const respuesta = await lector.question(`Para continuar escribe el anfitrión (${anfitrion}): `);
  lector.close();
  if (!confirmacionEsValida(respuesta, urlBase)) {
    terminar("Confirmación incorrecta. No se hizo ningún cambio.");
  }

  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migraciones aplicadas.");
  await cargarSemilla(db, configuracionDemoEnLaNube);
  console.log(`Demo cargada en ${nombreDeBase}: ${totalDeProductosDePrueba} productos de "${configuracionDemoEnLaNube.nombre}".`);
  imprimirUsuariosDePrueba();
} finally {
  await sql.end();
}
