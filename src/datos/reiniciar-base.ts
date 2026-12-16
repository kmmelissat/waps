import { sql } from "drizzle-orm";
import type { BaseLocal } from "./base-local";

export async function reiniciarBase(db: BaseLocal): Promise<void> {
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
