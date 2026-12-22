import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";
import { reiniciarBase } from "@/datos/reiniciar-base";
import { cargarSemilla, imprimirUsuariosDePrueba, totalDeProductosDePrueba } from "./cargar-semilla";

const { DATABASE_URL: urlBase } = leerEntorno();
const { db, sql } = conectarBaseLocal(urlBase, 4);
await reiniciarBase(db);
await cargarSemilla(db, configuracionTiendaCelulares);
await sql.end();
console.log(`Semilla cargada en ${new URL(urlBase).pathname.slice(1)}: ${totalDeProductosDePrueba} productos.`);
imprimirUsuariosDePrueba();
