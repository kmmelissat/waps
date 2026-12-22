import { eq } from "drizzle-orm";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { diasDeSimulacionPorDefecto } from "@/config/quiebres";
import { ajustesDeQuiebresDelComercio, ajustesDelPanelDelComercio, horasParaPagarDelComercio } from "@/datos/comercio";
import { leerQuiebres } from "@/datos/inventario/quiebres";
import { simularConHistorial } from "@/datos/inventario/simulacion";
import { leerProductosDelCarrito } from "@/datos/inventario/catalogo";
import { buscarPedidoParaSeguimiento, obtenerPedidoDeCliente } from "@/datos/pedidos/consultas";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";
import { conciliar } from "@/datos/inventario/conciliar";
import { consultarExistencias } from "@/datos/inventario/consultas";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { empeoroElTiempo } from "@/dominio/tiempos";
import { liberarReserva, reservarPorCantidad } from "@/datos/inventario/reservas";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { listarPedidos } from "@/datos/pedidos/consultas";
import { crearPedido } from "@/datos/pedidos/crear";
import { vencerPedidosSegunPlazoDelComercio } from "@/datos/pedidos/vencer-sin-pagar";
import { estadoDePedidoCancelado } from "@/config/estados";
import { categoria, pedido, pedidoLinea, producto, sucursal } from "@/datos/esquema";

const archivoBase = "tiempos/linea-base.json";
const medidasDeTiempo = z.record(z.string(), z.number());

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

async function lineaDePedidoDeMedicion(sucursalId: string, productoId: string): Promise<string> {
  await db
    .insert(pedido)
    .values({ codigo: "P-TIEMPOS", sucursalId, clienteNombre: "Medición de tiempos", estado: "cancelado" })
    .onConflictDoNothing({ target: pedido.codigo });
  const [cabecera] = await db.select({ id: pedido.id }).from(pedido).where(eq(pedido.codigo, "P-TIEMPOS"));
  if (!cabecera) {
    throw new Error("No se pudo preparar el pedido de medición");
  }
  const [existente] = await db.select({ id: pedidoLinea.id }).from(pedidoLinea).where(eq(pedidoLinea.pedidoId, cabecera.id)).limit(1);
  if (existente) {
    return existente.id;
  }
  const [creada] = await db
    .insert(pedidoLinea)
    .values({ pedidoId: cabecera.id, productoId, cantidad: 1, precioCentavos: 0, costoCentavos: 0 })
    .returning({ id: pedidoLinea.id });
  if (!creada) {
    throw new Error("No se pudo preparar la línea de medición");
  }
  return creada.id;
}

const lineaDeMedicion = await lineaDePedidoDeMedicion(unaSucursal.id, unProducto.id);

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
      pedidoLineaId: lineaDeMedicion,
    });
    if (resultado.ok) {
      await liberarReserva(db, resultado.reservaId);
    }
  }),
  "accion.conciliar_ms": await mediana(5, () => conciliar(db)),
};

const repeticionesDePedidos = 15;
const sucursalDeMedicion = unaSucursal.id;
const productoDeMedicion = unProducto.id;

async function crearPedidoDeMedicion(): Promise<string> {
  const creado = await crearPedido(db, {
    sucursalId: sucursalDeMedicion,
    clienteNombre: "Medición de tiempos",
    creadoPorId: null,
    lineas: [{ tipo: "cantidad", productoId: productoDeMedicion, cantidad: cantidadPositiva(1) }],
    ahora: new Date(),
  });
  if (!creado.ok) {
    throw new Error(`No se pudo crear el pedido de medición: ${creado.motivo}`);
  }
  return creado.pedidoId;
}

async function cancelarPedidosDeMedicion(ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    await cambiarEstadoDePedido(db, { id, a: estadoDePedidoCancelado, usuarioId: null, soloDesde: "cualquiera" });
  }
}

await registrarEntradaPorCantidad(db, {
  productoId: productoDeMedicion,
  sucursalId: sucursalDeMedicion,
  cantidad: cantidadPositiva(2 * (repeticionesDePedidos + 1)),
  costoUnitarioCentavos: centavosNoNegativos(100),
});

const pedidosCreados: string[] = [];
medidos["accion.crear_pedido_ms"] = await mediana(repeticionesDePedidos, async () => {
  pedidosCreados.push(await crearPedidoDeMedicion());
});
await cancelarPedidosDeMedicion(pedidosCreados);

const pedidosPorPagar: string[] = [];
for (let i = 0; i <= repeticionesDePedidos; i += 1) {
  pedidosPorPagar.push(await crearPedidoDeMedicion());
}
const pendientesDePago = [...pedidosPorPagar];
medidos["accion.cambiar_estado_pedido_ms"] = await mediana(repeticionesDePedidos, async () => {
  const id = pendientesDePago.shift();
  if (id !== undefined) {
    await cambiarEstadoDePedido(db, { id, a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  }
});
await cancelarPedidosDeMedicion(pedidosPorPagar);

medidos["accion.listar_pedidos_ms"] = await mediana(repeticionesDePedidos, () =>
  listarPedidos(db, { alcance: "todas", ahora: new Date() }),
);
medidos["accion.vencer_pedidos_ms"] = await mediana(repeticionesDePedidos, () =>
  vencerPedidosSegunPlazoDelComercio(db, new Date()),
);

const pedidoParaLeer = await crearPedidoDeMedicion();
const [codigoParaLeer] = await db.select({ codigo: pedido.codigo }).from(pedido).where(eq(pedido.id, pedidoParaLeer));
const enlaceParaLeer = codigoParaLeer === undefined ? null : await buscarPedidoParaSeguimiento(db, codigoParaLeer.codigo);
if (codigoParaLeer === undefined || enlaceParaLeer?.token == null) {
  throw new Error("No se pudo preparar el pedido de la tienda para medir la lectura");
}
const tokenParaLeer = enlaceParaLeer.token;

medidos["accion.tienda_ver_pedido_ms"] = await mediana(repeticionesDePedidos, async () => {
  const ahora = new Date();
  await obtenerPedidoDeCliente(db, { codigo: codigoParaLeer.codigo, token: tokenParaLeer, ahora });
  await ajustesDelPanelDelComercio(db);
  await horasParaPagarDelComercio(db);
});
medidos["accion.tienda_buscar_pedido_ms"] = await mediana(repeticionesDePedidos, () => buscarPedidoParaSeguimiento(db, codigoParaLeer.codigo));
medidos["accion.tienda_leer_carrito_ms"] = await mediana(repeticionesDePedidos, () =>
  leerProductosDelCarrito(db, [productoDeMedicion], new Date()),
);
await cancelarPedidosDeMedicion([pedidoParaLeer]);

medidos["accion.quiebres_leer_ms"] = await mediana(repeticionesDePedidos, async () => {
  const ajustes = await ajustesDeQuiebresDelComercio(db);
  await leerQuiebres(db, { sucursalesIds: "todas", ahora: new Date(), ajustes });
});
medidos["accion.quiebres_simular_ms"] = await mediana(repeticionesDePedidos, async () => {
  const ajustes = await ajustesDeQuiebresDelComercio(db);
  await simularConHistorial(db, { sucursalesIds: "todas", hasta: new Date(), dias: diasDeSimulacionPorDefecto, ajustes });
});

if (existsSync("evidencia/tiempos-ui.json")) {
  Object.assign(medidos, medidasDeTiempo.parse(JSON.parse(readFileSync("evidencia/tiempos-ui.json", "utf8"))));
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
  const base = medidasDeTiempo.parse(JSON.parse(readFileSync(archivoBase, "utf8")));
  let advertencias = 0;
  for (const [nombre, actual] of Object.entries(medidos)) {
    const anterior = base[nombre];
    if (anterior === undefined) {
      console.log(`  ${nombre}: ${actual} ms (sin línea base)`);
      continue;
    }
    const empeoro = empeoroElTiempo(actual, anterior);
    advertencias += empeoro ? 1 : 0;
    console.log(`  ${empeoro ? "ADVERTENCIA" : "ok"}  ${nombre}: ${actual} ms (base ${anterior} ms)`);
  }
  console.log(advertencias === 0 ? "Tiempos dentro del margen." : `${advertencias} tiempos pasaron de 3 veces la base y de 5 ms (solo advertencia).`);
}
