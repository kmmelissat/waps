import bcrypt from "bcryptjs";
import { asc, eq } from "drizzle-orm";
import { configuracionTiendaCelulares as configuracion } from "@/config/tienda-celulares";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";
import {
  campoDefinicion,
  categoria,
  comercio,
  pedido,
  transicionDeEstado,
  proveedor,
  producto,
  reglaDeReorden,
  sucursal,
  usuario,
  usuarioSucursal,
} from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { crearPedido, type LineaSolicitada } from "@/datos/pedidos/crear";
import { reiniciarBase } from "@/datos/reiniciar-base";
import { validarAtributos } from "@/dominio/atributos";
import { completarImei } from "@/dominio/imei";
import { accesoriosDePrueba, clientesDePrueba, contrasenaDePrueba, equiposDePrueba, otrosEquiposDePrueba, usuariosDePrueba } from "./datos-de-prueba";

const { DATABASE_URL: urlBase } = leerEntorno();
const { db, sql } = conectarBaseLocal(urlBase, 4);
await reiniciarBase(db);

await db.insert(comercio).values({
  nombre: configuracion.nombre,
  moneda: configuracion.moneda,
  localidad: configuracion.localidad,
  zonaHoraria: configuracion.zonaHoraria,
  configuracion,
});

const sucursales = await db.insert(sucursal).values(configuracion.sucursales).returning();
const idDeSucursal = (codigo: string): string => {
  const encontrada = sucursales.find((s) => s.codigo === codigo);
  if (!encontrada) throw new Error(`Sucursal desconocida: ${codigo}`);
  return encontrada.id;
};

const idsDeCategoria = new Map<string, string>();
for (const definicion of configuracion.categorias) {
  const [creada] = await db
    .insert(categoria)
    .values({
      codigo: definicion.codigo,
      nombre: definicion.nombre,
      rastreo: definicion.rastreo,
      etiquetaIdentificador: definicion.identificador?.etiqueta ?? null,
      validacionIdentificador: definicion.identificador?.validacion ?? null,
    })
    .returning({ id: categoria.id });
  if (!creada) throw new Error("No se creó la categoría");
  idsDeCategoria.set(definicion.codigo, creada.id);
  if (definicion.campos.length > 0) {
    await db.insert(campoDefinicion).values(
      definicion.campos.map((campo) => ({
        categoriaId: creada.id,
        clave: campo.clave,
        etiqueta: campo.etiqueta,
        tipo: campo.tipo,
        obligatorio: campo.obligatorio,
        unico: campo.unico,
        opciones: campo.opciones ?? null,
      })),
    );
  }
}

const proveedores = await db
  .insert(proveedor)
  .values([
    { nombre: "Distribuidora Uno", diasDeEntrega: 5 },
    { nombre: "Importadora Dos", diasDeEntrega: 12 },
  ])
  .returning({ id: proveedor.id, diasDeEntrega: proveedor.diasDeEntrega });
const [proveedorEquipos, proveedorAccesorios] = proveedores;
if (!proveedorEquipos || !proveedorAccesorios) throw new Error("Faltan proveedores");

const idEquipos = idsDeCategoria.get("equipos") ?? "";
const idAccesorios = idsDeCategoria.get("accesorios") ?? "";
const camposDe = (codigo: string) => configuracion.categorias.find((c) => c.codigo === codigo)?.campos ?? [];

let semillaDeImei = 351234000000;
function siguienteImei() {
  semillaDeImei += 7919;
  return completarImei(String(semillaDeImei).padStart(14, "0"));
}

let azar = 12345;
function enteroDePrueba(maximo: number): number {
  azar = (azar * 1103515245 + 12345) % 2147483648;
  return azar % (maximo + 1);
}

const productosDeEquipos = [];
for (const equipo of equiposDePrueba) {
  const atributos = { marca: equipo.marca, almacenamiento: equipo.almacenamiento, color: equipo.color };
  const problemas = validarAtributos(camposDe("equipos"), atributos);
  if (problemas.length > 0) throw new Error(`${equipo.sku}: ${problemas.join(", ")}`);
  const [creado] = await db
    .insert(producto)
    .values({ categoriaId: idEquipos, proveedorId: proveedorEquipos.id, sku: equipo.sku, nombre: equipo.nombre, atributos, precioCentavos: equipo.precioCentavos })
    .returning({ id: producto.id });
  if (!creado) throw new Error("No se creó el producto");
  productosDeEquipos.push({ id: creado.id, modelo: equipo });
}

const productosDeOtrosEquipos = [];
for (const otro of otrosEquiposDePrueba) {
  const idDeLaCategoria = idsDeCategoria.get(otro.categoria) ?? "";
  const atributos = { marca: otro.marca };
  const problemas = validarAtributos(camposDe(otro.categoria), atributos);
  if (problemas.length > 0) throw new Error(`${otro.sku}: ${problemas.join(", ")}`);
  const [creado] = await db
    .insert(producto)
    .values({ categoriaId: idDeLaCategoria, proveedorId: proveedorEquipos.id, sku: otro.sku, nombre: otro.nombre, atributos, precioCentavos: otro.precioCentavos })
    .returning({ id: producto.id });
  if (!creado) throw new Error("No se creó el producto");
  productosDeOtrosEquipos.push({ id: creado.id, modelo: otro });
}

const productosDeAccesorios = [];
for (const accesorio of accesoriosDePrueba) {
  const atributos = { compatibilidad: accesorio.compatibilidad };
  const problemas = validarAtributos(camposDe("accesorios"), atributos);
  if (problemas.length > 0) throw new Error(`${accesorio.sku}: ${problemas.join(", ")}`);
  const [creado] = await db
    .insert(producto)
    .values({ categoriaId: idAccesorios, proveedorId: proveedorAccesorios.id, sku: accesorio.sku, nombre: accesorio.nombre, atributos, precioCentavos: accesorio.precioCentavos })
    .returning({ id: producto.id });
  if (!creado) throw new Error("No se creó el producto");
  productosDeAccesorios.push({ id: creado.id, modelo: accesorio });
}

await db.insert(reglaDeReorden).values([
  ...configuracion.categorias
    .filter((definicion) => definicion.codigo !== "accesorios")
    .map((definicion) => ({
      categoriaId: idsDeCategoria.get(definicion.codigo) ?? "",
      diasDeEntregaProveedor: proveedorEquipos.diasDeEntrega,
      reserva: configuracion.reorden.reservaPorDefecto,
    })),
  { categoriaId: idAccesorios, diasDeEntregaProveedor: proveedorAccesorios.diasDeEntrega, reserva: configuracion.reorden.reservaPorDefecto },
]);

const codigosDeSucursal = configuracion.sucursales.map((s) => s.codigo);
const unidadesLibres = new Map<string, string[]>(codigosDeSucursal.map((codigo) => [codigo, []]));
let numeroDeSerie = 1000;
for (const { id, modelo } of [...productosDeEquipos, ...productosDeOtrosEquipos]) {
  const conImei = "almacenamiento" in modelo;
  for (const codigo of codigosDeSucursal) {
    const cantidad = enteroDePrueba(4) + (codigo === "cascadas" ? 2 : 0);
    for (let i = 0; i < cantidad; i += 1) {
      const usado = i % 4 === 3;
      numeroDeSerie += 1;
      const entrada = await registrarEntradaDeUnidad(db, {
        productoId: id,
        sucursalId: idDeSucursal(codigo),
        identificador: conImei ? siguienteImei() : `SER-${modelo.sku}-${numeroDeSerie}`,
        condicion: usado ? "usado" : "nuevo",
        costoCentavos: centavosNoNegativos(usado ? Math.round(modelo.costoCentavos * 0.7) : modelo.costoCentavos),
      });
      if (!entrada.ok) {
        throw new Error(`La semilla no pudo registrar un equipo: ${entrada.motivo}`);
      }
      unidadesLibres.get(codigo)?.push(entrada.unidadId);
    }
  }
}

const skuSinExistencias = "AC-FUN-A2";
const accesoriosConExistencias: { id: string; sucursal: string }[] = [];
for (const { id, modelo } of productosDeAccesorios) {
  if (modelo.sku === skuSinExistencias) continue;
  for (const codigo of codigosDeSucursal) {
    const cantidad = enteroDePrueba(modelo.precioCentavos < 1500 ? 14 : 8);
    if (cantidad === 0) continue;
    const entrada = await registrarEntradaPorCantidad(db, {
      productoId: id,
      sucursalId: idDeSucursal(codigo),
      cantidad: cantidadPositiva(cantidad),
      costoUnitarioCentavos: centavosNoNegativos(modelo.costoCentavos),
      motivo: "carga inicial",
    });
    if (!entrada.ok) {
      throw new Error(`La semilla no pudo registrar un accesorio: ${entrada.motivo}`);
    }
    accesoriosConExistencias.push({ id, sucursal: codigo });
  }
}

const milisegundosPorHora = 3_600_000;
const ahoraDeLaSemilla = new Date();
const hace = (horas: number) => new Date(ahoraDeLaSemilla.getTime() - horas * milisegundosPorHora);
const rutaDeEstados = ["reservado", "pagado", "preparado", "entregado"] as const;
let numeroDeCliente = 0;

async function crearPedidoDePrueba(codigo: string, linea: LineaSolicitada, final: (typeof rutaDeEstados)[number] | "cancelado", horasAtras: number): Promise<boolean> {
  numeroDeCliente += 1;
  const creado = await crearPedido(db, {
    sucursalId: idDeSucursal(codigo),
    clienteNombre: clientesDePrueba[numeroDeCliente % clientesDePrueba.length] ?? "Cliente de ejemplo",
    creadoPorId: null,
    lineas: [linea],
    ahora: ahoraDeLaSemilla,
  });
  if (!creado.ok) return false;
  const pasos = final === "cancelado" ? ["pagado", "cancelado"] : rutaDeEstados.slice(1, rutaDeEstados.indexOf(final) + 1);
  for (const paso of pasos) {
    const cambio = await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: paso, usuarioId: null, soloDesde: "cualquiera" });
    if (!cambio.ok) throw new Error(`La semilla no pudo pasar un pedido a ${paso}: ${cambio.motivo}`);
  }
  const inicio = hace(horasAtras);
  const transiciones = await db.select({ id: transicionDeEstado.id }).from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, creado.pedidoId)).orderBy(asc(transicionDeEstado.creadoEn));
  for (const [indice, transicion] of transiciones.entries()) {
    const fecha = new Date(Math.min(inicio.getTime() + indice * 2 * milisegundosPorHora, ahoraDeLaSemilla.getTime()));
    await db.update(transicionDeEstado).set({ creadoEn: fecha }).where(eq(transicionDeEstado.id, transicion.id));
  }
  await db.update(pedido).set({ creadoEn: inicio, actualizadoEn: inicio }).where(eq(pedido.id, creado.pedidoId));
  return true;
}

function lineaParaUnPedido(indice: number): { codigo: string; linea: LineaSolicitada } | null {
  if (indice % 3 !== 0) {
    for (let intento = 0; intento < codigosDeSucursal.length; intento += 1) {
      const codigo = codigosDeSucursal[(indice + intento) % codigosDeSucursal.length] ?? "";
      const unidadId = unidadesLibres.get(codigo)?.pop();
      if (unidadId !== undefined) return { codigo, linea: { tipo: "unidad", unidadId } };
    }
  }
  const accesorio = accesoriosConExistencias[(indice * 7) % accesoriosConExistencias.length];
  if (accesorio === undefined) return null;
  return { codigo: accesorio.sucursal, linea: { tipo: "cantidad", productoId: accesorio.id, cantidad: cantidadPositiva(1 + (indice % 3)) } };
}

const finalesHistoricos = ["pagado", "pagado", "pagado", "pagado", "preparado", "preparado", "entregado", "entregado", "entregado", "cancelado"] as const;
const totalDePedidosHistoricos = 64;
for (let indice = 0; indice < totalDePedidosHistoricos; indice += 1) {
  const propuesta = lineaParaUnPedido(indice);
  if (propuesta === null) continue;
  const dias = indice < 9 ? indice : 9 + Math.floor(((indice - 9) * 51) / (totalDePedidosHistoricos - 9));
  const horasAtras = dias * 24 + (indice < 2 ? 1 + indice * 3 : 2 + enteroDePrueba(10));
  await crearPedidoDePrueba(propuesta.codigo, propuesta.linea, finalesHistoricos[indice % finalesHistoricos.length] ?? "pagado", horasAtras);
}

for (const [indice, horas] of [1, 5, 22, 40, 46, 60].entries()) {
  const propuesta = lineaParaUnPedido(100 + indice);
  if (propuesta !== null) await crearPedidoDePrueba(propuesta.codigo, propuesta.linea, "reservado", horas);
}

const claveHash = await bcrypt.hash(contrasenaDePrueba, 10);
for (const persona of usuariosDePrueba) {
  const [creado] = await db
    .insert(usuario)
    .values({ nombre: persona.nombre, correo: persona.correo, claveHash, rol: persona.rol })
    .returning({ id: usuario.id });
  if (!creado) throw new Error("No se creó el usuario");
  for (const codigo of persona.sucursales) {
    await db.insert(usuarioSucursal).values({ usuarioId: creado.id, sucursalId: idDeSucursal(codigo) });
  }
}

await sql.end();
console.log(`Semilla cargada en ${new URL(urlBase).pathname.slice(1)}: ${equiposDePrueba.length + otrosEquiposDePrueba.length + accesoriosDePrueba.length} productos.`);
for (const persona of usuariosDePrueba) {
  console.log(`  ${persona.rol.padEnd(10)} ${persona.correo}  clave: ${contrasenaDePrueba}`);
}
