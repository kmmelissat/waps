import { leerEntorno } from "@/config/entorno";
import { exigirBaseLocal } from "@/datos/base-local";
import { crearConexion } from "@/datos/cliente";
import { conciliar } from "@/datos/inventario/conciliar";

const { DATABASE_URL: urlBase } = leerEntorno();
exigirBaseLocal(urlBase);
const { db, sql } = crearConexion(urlBase, 1);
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
