import { migrate } from "drizzle-orm/postgres-js/migrator";
import { nombreDeBaseDePrueba, urlDeBaseDePrueba } from "@/config/base-de-prueba";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";

const paraPruebas = process.argv.includes("--prueba");
const urlBase = paraPruebas ? urlDeBaseDePrueba(process.env.BASE_DE_PRUEBA) : leerEntorno().DATABASE_URL;

if (paraPruebas) {
  const nombre = nombreDeBaseDePrueba(process.env.BASE_DE_PRUEBA);
  const { sql: administracion } = conectarBaseLocal(urlDeBaseDePrueba(undefined), 1);
  const [existe] = await administracion`select 1 as existe from pg_database where datname = ${nombre}`;
  if (existe === undefined) {
    await administracion.unsafe(`create database "${nombre}"`);
    console.log(`Base de pruebas creada: ${nombre}`);
  }
  await administracion.end();
}

const { db, sql } = conectarBaseLocal(urlBase, 1);
await migrate(db, { migrationsFolder: "./drizzle" });
await sql.end();
console.log(`Migraciones aplicadas a ${new URL(urlBase).pathname.slice(1)}`);
