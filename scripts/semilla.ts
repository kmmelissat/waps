import bcrypt from "bcryptjs";
import { configuracionTiendaCelulares as configuracion } from "@/config/tienda-celulares";
import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal } from "@/datos/base-local";
import {
  campoDefinicion,
  categoria,
  comercio,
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
import { accesoriosDePrueba, contrasenaDePrueba, equiposDePrueba, usuariosDePrueba } from "./datos-de-prueba";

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
  { categoriaId: idEquipos, diasDeEntregaProveedor: proveedorEquipos.diasDeEntrega, reserva: configuracion.reorden.reservaPorDefecto },
  { categoriaId: idAccesorios, diasDeEntregaProveedor: proveedorAccesorios.diasDeEntrega, reserva: configuracion.reorden.reservaPorDefecto },
]);

const equiposReservables: { unidadId: string; sucursal: string }[] = [];
for (const { id, modelo } of productosDeEquipos) {
  for (const codigo of ["centro", "norte"]) {
    const cantidad = 2 + enteroDePrueba(3);
    for (let i = 0; i < cantidad; i += 1) {
      const entrada = await registrarEntradaDeUnidad(db, {
        productoId: id,
        sucursalId: idDeSucursal(codigo),
        identificador: siguienteImei(),
        condicion: i % 4 === 3 ? "usado" : "nuevo",
        costoCentavos: centavosNoNegativos(i % 4 === 3 ? Math.round(modelo.costoCentavos * 0.7) : modelo.costoCentavos),
      });
      if (!entrada.ok) {
        throw new Error(`La semilla no pudo registrar un equipo: ${entrada.motivo}`);
      }
      equiposReservables.push({ unidadId: entrada.unidadId, sucursal: codigo });
    }
  }
}

const accesoriosReservables: { id: string; sucursal: string }[] = [];
for (const { id, modelo } of productosDeAccesorios) {
  for (const codigo of ["centro", "norte"]) {
    const cantidad = enteroDePrueba(40);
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
    accesoriosReservables.push({ id, sucursal: codigo });
  }
}

const pedidosDeEjemplo: { sucursal: string; linea: LineaSolicitada }[] = [
  ...equiposReservables.slice(0, 3).map(({ unidadId, sucursal: codigo }) => ({
    sucursal: codigo,
    linea: { tipo: "unidad", unidadId } as const,
  })),
  ...accesoriosReservables.slice(0, 4).map(({ id, sucursal: codigo }) => ({
    sucursal: codigo,
    linea: { tipo: "cantidad", productoId: id, cantidad: cantidadPositiva(1) } as const,
  })),
];
for (const [indice, { sucursal: codigo, linea }] of pedidosDeEjemplo.entries()) {
  const creado = await crearPedido(db, {
    sucursalId: idDeSucursal(codigo),
    clienteNombre: `Cliente de ejemplo ${indice + 1}`,
    creadoPorId: null,
    lineas: [linea],
    ahora: new Date(),
  });
  if (!creado.ok) {
    throw new Error(`La semilla no pudo crear un pedido de ejemplo: ${creado.motivo}`);
  }
  const pagado = await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  if (!pagado.ok) {
    throw new Error(`La semilla no pudo pagar un pedido de ejemplo: ${pagado.motivo}`);
  }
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
console.log(`Semilla cargada en ${new URL(urlBase).pathname.slice(1)}: ${equiposDePrueba.length + accesoriosDePrueba.length} productos.`);
for (const persona of usuariosDePrueba) {
  console.log(`  ${persona.rol.padEnd(10)} ${persona.correo}  clave: ${contrasenaDePrueba}`);
}
