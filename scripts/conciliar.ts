import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";
import { conciliar } from "@/datos/inventario/conciliar";

const { DATABASE_URL: urlBase } = leerEntorno();
const { db, sql } = conectarBaseLocal(urlBase, 1);
const discrepancias = await conciliar(db);
await sql.end();

if (discrepancias.length === 0) {
  console.log("Las existencias cuadran con los movimientos.");
} else {
  for (const d of discrepancias) {
    console.error(`${d.tipo}: ${d.detalle}`);
  }
  process.exitCode = 1;
}
