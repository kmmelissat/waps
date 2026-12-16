import { eq } from "drizzle-orm";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";
import { conciliar } from "@/datos/inventario/conciliar";
import { consultarExistencias } from "@/datos/inventario/consultas";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { liberarReserva, reservarPorCantidad } from "@/datos/inventario/reservas";
import { categoria, producto, sucursal } from "@/datos/esquema";

const archivoBase = "tiempos/linea-base.json";
const margenRelativo = 1.5;
const margenAbsolutoMs = 100;

const { DATABASE_URL: urlBase } = leerEntorno();
const { db, sql } = conectarBaseLocal(urlBase, 2);

async function mediana(repeticiones: number, accion: () => Promise<unknown>): Promise<number> {
  await accion();
  const duraciones: number[] = [];
  for (let i = 0; i < repeticiones; i += 1) {
    const inicio = performance.now();
    await accion();
    duraciones.push(performance.now() - inicio);
  }
  duraciones.sort((a, b) => a - b);
  return Math.round((duraciones[Math.floor(duraciones.length / 2)] ?? 0) * 10) / 10;
}

const [unProducto] = await db
  .select({ id: producto.id })
  .from(producto)
  .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
  .where(eq(categoria.rastreo, "por_cantidad"))
  .limit(1);
const [unaSucursal] = await db.select({ id: sucursal.id }).from(sucursal).limit(1);
if (!unProducto || !unaSucursal) {
  throw new Error("La base no tiene datos: ejecuta npm run semilla (o npm run e2e) antes de medir tiempos.");
}

const medidos: Record<string, number> = {
  "accion.consultar_existencias_ms": await mediana(15, () => consultarExistencias(db, "todas", new Date())),
  "accion.registrar_entrada_ms": await mediana(15, () =>
    registrarEntradaPorCantidad(db, {
      productoId: unProducto.id,
      sucursalId: unaSucursal.id,
      cantidad: cantidadPositiva(1),
      costoUnitarioCentavos: centavosNoNegativos(100),
    }),
  ),
  "accion.reservar_y_liberar_ms": await mediana(15, async () => {
    const resultado = await reservarPorCantidad(db, {
      productoId: unProducto.id,
      sucursalId: unaSucursal.id,
      cantidad: cantidadPositiva(1),
    });
    if (resultado.ok) {
      await liberarReserva(db, resultado.reservaId);
    }
  }),
  "accion.conciliar_ms": await mediana(5, () => conciliar(db)),
};

if (existsSync("evidencia/tiempos-ui.json")) {
  Object.assign(medidos, JSON.parse(readFileSync("evidencia/tiempos-ui.json", "utf8")) as Record<string, number>);
}
await sql.end();

if (process.argv.includes("--guardar-base")) {
  if (existsSync(archivoBase) && !process.argv.includes("--aprobado-por-el-dueno")) {
    console.error(`${archivoBase} ya existe y no se actualiza sin aprobación. Si ya la tienes, agrega --aprobado-por-el-dueno.`);
    process.exitCode = 1;
  } else {
    writeFileSync(archivoBase, `${JSON.stringify(medidos, null, 2)}\n`);
    console.log(`Línea base guardada en ${archivoBase}`);
  }
} else if (!existsSync(archivoBase)) {
  console.log("No hay línea base de tiempos todavía. Medido:", medidos);
} else {
  const base = JSON.parse(readFileSync(archivoBase, "utf8")) as Record<string, number>;
  let advertencias = 0;
  for (const [nombre, actual] of Object.entries(medidos)) {
    const anterior = base[nombre];
    if (anterior === undefined) {
      console.log(`  ${nombre}: ${actual} ms (sin línea base)`);
      continue;
    }
    const empeoro = actual > anterior * margenRelativo && actual - anterior > margenAbsolutoMs;
    advertencias += empeoro ? 1 : 0;
    console.log(`  ${empeoro ? "ADVERTENCIA" : "ok"}  ${nombre}: ${actual} ms (base ${anterior} ms)`);
  }
  console.log(advertencias === 0 ? "Tiempos dentro del margen." : `${advertencias} tiempos empeoraron más de 50% y 100 ms (solo advertencia).`);
}
