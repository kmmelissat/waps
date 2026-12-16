import { migrate } from "drizzle-orm/postgres-js/migrator";
import { leerEntorno } from "@/config/entorno";
import { exigirBaseLocal } from "@/datos/base-local";
import { crearConexion } from "@/datos/cliente";

const { DATABASE_URL: urlBase } = leerEntorno();
exigirBaseLocal(urlBase);

const { db, sql } = crearConexion(urlBase, 1);
await migrate(db, { migrationsFolder: "./drizzle" });
await sql.end();
console.log(`Migraciones aplicadas a ${new URL(urlBase).pathname.slice(1)}`);
