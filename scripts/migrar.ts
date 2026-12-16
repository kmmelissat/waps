import { migrate } from "drizzle-orm/postgres-js/migrator";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";

const { DATABASE_URL: urlBase } = leerEntorno();
const { db, sql } = conectarBaseLocal(urlBase, 1);
await migrate(db, { migrationsFolder: "./drizzle" });
await sql.end();
console.log(`Migraciones aplicadas a ${new URL(urlBase).pathname.slice(1)}`);
