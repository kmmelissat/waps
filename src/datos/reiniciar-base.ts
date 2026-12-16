import { sql } from "drizzle-orm";
import { exigirBaseLocal } from "./base-local";
import type { BaseDeDatos } from "./cliente";

export async function reiniciarBase(db: BaseDeDatos, urlBase: string): Promise<void> {
  exigirBaseLocal(urlBase);
  await db.execute(sql`
    do $$
    declare tablas text;
    begin
      select string_agg(format('%I', tablename), ', ') into tablas
      from pg_tables where schemaname = 'public';
      if tablas is not null then
        execute 'truncate table ' || tablas || ' restart identity cascade';
      end if;
    end $$;
  `);
}
