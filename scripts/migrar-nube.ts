import { migrate } from "drizzle-orm/postgres-js/migrator";
import { crearConexion } from "@/datos/cliente";
import { anfitrionDeConfirmacion, motivoDeRechazoDeBaseRemota } from "@/dominio/base-remota";

function terminar(mensaje: string): never {
  console.error(mensaje);
  process.exit(1);
}

const urlBase = process.env["DATABASE_URL_NUBE"] ?? "";
if (urlBase === "") {
  terminar("Falta DATABASE_URL_NUBE. Ejemplo: DATABASE_URL_NUBE='postgres://usuario:clave@host/base?sslmode=require' npm run db:migrar:nube");
}
const motivo = motivoDeRechazoDeBaseRemota(urlBase);
if (motivo !== null) {
  terminar(`Operación rechazada: ${motivo}.`);
}

const nombreDeBase = decodeURIComponent(new URL(urlBase).pathname.replace(/^\//, ""));
const { sql, db } = crearConexion(urlBase, 1);

try {
  console.log(`Base remota: ${anfitrionDeConfirmacion(urlBase)} / ${nombreDeBase}`);
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migraciones pendientes aplicadas. No se borró ni se cargó ningún dato.");
} finally {
  await sql.end();
}
