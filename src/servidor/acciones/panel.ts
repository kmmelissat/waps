"use server";
import { z } from "zod";
import { estadoDePedidoCancelado, estadoDePedidoSinPagar, estadosDePedido, etiquetaDePedidoVencido, etiquetasDeEstadoDePedido, estadosQueExigenMotivoAlCancelar, notaDeSucursalSinCancelar, reglasDeCambioDePedido, textosDeAccionDePedido } from "@/config/estados";
import { ajustesDeQuiebresDelComercio, ajustesDelPanelDelComercio, horasParaPagarDelComercio } from "@/datos/comercio";
import { consultarExistencias, productosVendibles, valorEnInventarioACosto } from "@/datos/inventario/consultas";
import { leerQuiebres } from "@/datos/inventario/quiebres";
import { listarPedidos, listarPedidosPorPartes, obtenerPedido } from "@/datos/pedidos/consultas";
import { ventasPagadas } from "@/datos/pedidos/ventas";
import { listarSucursales } from "@/datos/sucursales";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { variablesDeMarca } from "@/dominio/marca";
import { accionesOfrecidas } from "@/dominio/permisos";
import { agruparExistencias, antiguedad, fechaCorta, plazoRestante, plazoVencidoHace, reservasPorVencer, resumirExistencias, resumirProductos, sugerirTraslados } from "@/dominio/panel";
import { contarAgotados } from "@/dominio/quiebres";
import { diasDeHistorialDeVentas, resumirVentas } from "@/dominio/ventas";
import { definirAccion, definirAccionPublica } from "../definir-accion";
import { fotoPrincipalPorSku } from "../foto-principal-de-producto";

const milisegundosPorDia = 86_400_000;

function etiquetaDelDia(dia: string): string {
  const nombre = new Intl.DateTimeFormat("es-SV", { weekday: "short", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));
  return nombre.replace(".", "").replace(/^./, (letra) => letra.toUpperCase());
}

function dolaresEnteros(montoEnCentavos: number): string {
  return `$${Math.round(montoEnCentavos / 100).toLocaleString("en-US")}`;
}

function porcentaje(valor: number, maximo: number): number {
  return maximo <= 0 ? 0 : Math.round((valor / maximo) * 100);
}

const horasDeAvisoDeVencimiento = 12;
const maximoDeTraslados = 3;

function textoDelPeriodo(periodo: { readonly mes: string; readonly hastaDia: number }): string {
  const mes = new Intl.DateTimeFormat("es-SV", { month: "short", timeZone: "UTC" }).format(new Date(`${periodo.mes}-01T12:00:00Z`)).replace(".", "");
  return `1–${periodo.hastaDia} ${mes}`;
}

/** Marca · Leer el nombre, el logo y los colores del comercio */
export const marcaDelComercio = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const { marca } = await ajustesDelPanelDelComercio(db);
    return { ok: true, datos: { ...marca, variables: variablesDeMarca(marca) } };
  },
});

/** Resumen · Ver las cifras del día de mis sucursales */
export const resumenDelPanel = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const ahora = new Date();
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const ajustes = await ajustesDelPanelDelComercio(db);
    const horasParaPagar = await horasParaPagarDelComercio(db);
    const [pedidos, existencias, sucursales, ventas, valorDelInventario] = await Promise.all([
      listarPedidos(db, { alcance, ahora }),
      consultarExistencias(db, alcance, ahora),
      listarSucursales(db, alcance),
      ventasPagadas(db, { alcance, desde: new Date(ahora.getTime() - diasDeHistorialDeVentas * milisegundosPorDia), hasta: new Date(ahora.getTime() + milisegundosPorDia) }),
      valorEnInventarioACosto(db, alcance),
    ]);
    const filasDeQuiebres = await leerQuiebres(db, { sucursalesIds: alcance, ahora, ajustes: await ajustesDeQuiebresDelComercio(db) });
    const sinPagar = pedidos.filter((pedido) => pedido.estado === estadoDePedidoSinPagar);
    const porVencer = reservasPorVencer(sinPagar, ahora, horasParaPagar, horasDeAvisoDeVencimiento);
    const traslados = sugerirTraslados(existencias, ajustes.umbralPorAgotarse, maximoDeTraslados);
    const resumenDeVentas = resumirVentas(ventas, ahora, ajustes.zonaHoraria);
    const mayorDelDia = Math.max(...resumenDeVentas.porDia.map((dia) => dia.total));
    const productos = agruparExistencias(existencias);
    const resumen = resumirExistencias(productos, ajustes.umbralPorAgotarse);
    const mayorPorSucursal = Math.max(0, ...Object.values(resumen.unidadesPorSucursal));
    const anterior = resumenDeVentas.mesAnteriorMismosDias;
    return {
      ok: true,
      datos: {
        ventas: {
          mes: dolaresEnteros(resumenDeVentas.mes),
          variacion: anterior === null ? null : Math.round(((resumenDeVentas.mes - anterior) / anterior) * 100),
          periodoComparado: textoDelPeriodo(resumenDeVentas.periodoComparado),
          semana: formatearUsd(centavos(resumenDeVentas.porDia.reduce((suma, dia) => suma + dia.total, 0))),
          dias: resumenDeVentas.porDia.map((dia, indice) => ({
            dia: dia.dia,
            etiqueta: etiquetaDelDia(dia.dia),
            total: formatearUsd(centavos(dia.total)),
            corto: dolaresEnteros(dia.total),
            altura: Math.max(4, porcentaje(dia.total, mayorDelDia)),
            esHoy: indice === resumenDeVentas.porDia.length - 1,
          })),
        },
        pedidosPorPagar: sinPagar.length,
        valorEnInventario: dolaresEnteros(valorDelInventario),
        hoy: {
          porVencer: porVencer.map((reserva) => ({
            id: reserva.id,
            codigo: reserva.codigo,
            cliente: reserva.clienteNombre,
            total: formatearUsd(reserva.total),
            plazo: `Vence en ${reserva.horasRestantes} h`,
          })),
          porPagar: sinPagar.length,
          horasDeAviso: horasDeAvisoDeVencimiento,
          traslados: traslados.map((traslado) => ({
            sku: `${traslado.sku}|${traslado.hacia}`,
            texto: `${traslado.hacia} no tiene ${traslado.producto}. ${traslado.desde} tiene ${traslado.disponibleDesde}: pasa ${traslado.cantidad}.`,
          })),
        },
        unidades: resumen.unidades,
        reservadas: resumen.reservadas,
        porAgotarse: resumen.porAgotarse,
        agotados: contarAgotados(filasDeQuiebres.map((fila) => fila.evaluacion)),
        umbral: ajustes.umbralPorAgotarse,
        recientes: pedidos.slice(0, 5).map((pedido) => ({
          id: pedido.id,
          codigo: pedido.codigo,
          cliente: pedido.clienteNombre,
          sucursal: pedido.sucursal,
          total: formatearUsd(pedido.total),
          estado: pedido.estado,
          etiqueta: etiquetasDeEstadoDePedido[pedido.estado] ?? pedido.estado,
          detalle: pedido.estado === estadoDePedidoSinPagar ? plazoRestante(pedido.creadoEn, ahora, horasParaPagar) : antiguedad(pedido.creadoEn, ahora),
        })),
        porReponer: resumen.porReponer.map((producto) => ({
          nombre: producto.nombre,
          sku: producto.sku,
          disponible: producto.disponible,
        })),
        porSucursal: sucursales.map((sucursal) => ({
          id: sucursal.id,
          nombre: sucursal.nombre,
          direccion: ajustes.sucursales.find((s) => s.codigo === sucursal.codigo)?.direccion ?? null,
          unidades: resumen.unidadesPorSucursal[sucursal.id] ?? 0,
          nivel: porcentaje(resumen.unidadesPorSucursal[sucursal.id] ?? 0, mayorPorSucursal),
        })),
      },
    };
  },
});

const pedidosPorParte = 20;

function etiquetaDelPedido(estado: string, vencido: boolean): string {
  return vencido ? etiquetaDePedidoVencido : (etiquetasDeEstadoDePedido[estado] ?? estado);
}

/** Sucursales · Ver las sucursales a las que tengo acceso con su dirección y horario */
export const sucursalesDelPanel = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const [sucursales, ajustes] = await Promise.all([listarSucursales(db, alcance), ajustesDelPanelDelComercio(db)]);
    return {
      ok: true,
      datos: sucursales.map((sucursal) => {
        const ficha = ajustes.sucursales.find((s) => s.codigo === sucursal.codigo);
        return { id: sucursal.id, nombre: sucursal.nombre, direccion: ficha?.direccion ?? null, horario: ficha?.horario ?? null };
      }),
    };
  },
});

/** Contacto · Ver los teléfonos del comercio */
export const contactosDelComercio = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const { contactos } = await ajustesDelPanelDelComercio(db);
    return { ok: true, datos: contactos };
  },
});

/** Pedidos · Ver una parte de los pedidos de mis sucursales, ya lista para mostrar */
export const pedidosDelPanel = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({
    estado: z.enum(Object.keys(estadosDePedido.transiciones) as [string, ...string[]]).optional(),
    sucursalId: z.uuid().optional(),
    busqueda: z.string().trim().max(60).optional(),
    despuesDe: z.string().regex(/^[0-9T:.\-Z]+\|[0-9a-f-]{36}$/).nullable().default(null),
  }),
  async ejecutar({ usuario, entrada, db }) {
    const ahora = new Date();
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const horasParaPagar = await horasParaPagarDelComercio(db);
    const parte = await listarPedidosPorPartes(db, {
      alcance,
      ...(entrada.estado === undefined ? {} : { estado: entrada.estado }),
      ...(entrada.sucursalId === undefined ? {} : { sucursalId: entrada.sucursalId }),
      ...(entrada.busqueda === undefined ? {} : { busqueda: entrada.busqueda }),
      limite: pedidosPorParte,
      despuesDe: entrada.despuesDe,
      ahora,
    });
    return {
      ok: true,
      datos: {
        siguiente: parte.siguiente,
        pedidos: parte.filas.map((fila) => ({
          id: fila.id,
          codigo: fila.codigo,
          cliente: fila.clienteNombre,
          sucursal: fila.sucursal,
          total: formatearUsd(fila.total),
          productos: resumirProductos(fila.productos),
          estado: fila.vencido ? "vencido" : fila.estado,
          etiqueta: etiquetaDelPedido(fila.estado, fila.vencido),
          plazo: fila.vencido
            ? plazoVencidoHace(fila.creadoEn, ahora, horasParaPagar)
            : fila.estado === estadoDePedidoSinPagar
              ? plazoRestante(fila.creadoEn, ahora, horasParaPagar)
              : antiguedad(fila.creadoEn, ahora),
        })),
      },
    };
  },
});

/** Pedidos · Ver un pedido de mis sucursales completo, con su historial, listo para mostrar */
export const detalleDelPedido = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({ pedidoId: z.uuid() }),
  async ejecutar({ usuario, entrada, db }) {
    const ahora = new Date();
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const detalle = await obtenerPedido(db, { pedidoId: entrada.pedidoId, alcance, ahora });
    if (detalle === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const [ajustes, horasParaPagar] = await Promise.all([ajustesDelPanelDelComercio(db), horasParaPagarDelComercio(db)]);
    const ficha = ajustes.sucursales.find((s) => s.nombre === detalle.sucursal);
    const acciones = accionesOfrecidas(usuario.rol, detalle.estado, estadosDePedido, reglasDeCambioDePedido).map((accion) => ({
      ...accion,
      boton: textosDeAccionDePedido[accion.a]?.boton ?? accion.a,
      confirmacion: textosDeAccionDePedido[accion.a]?.confirmacion ?? null,
    }));
    const finDelPlazo = new Date(detalle.creadoEn.getTime() + horasParaPagar * 3_600_000);
    return {
      ok: true,
      datos: {
        id: detalle.id,
        codigo: detalle.codigo,
        estado: detalle.vencido ? "vencido" : detalle.estado,
        etiqueta: etiquetaDelPedido(detalle.estado, detalle.vencido),
        plazo: detalle.estado === estadoDePedidoSinPagar ? plazoRestante(detalle.creadoEn, ahora, horasParaPagar) : null,
        avisoDeVencido: detalle.vencido ? `Venció el ${fechaCorta(finDelPlazo, ajustes.zonaHoraria)}. Las unidades volvieron al inventario. Crea un pedido nuevo.` : null,
        cliente: detalle.clienteNombre,
        telefono: detalle.clienteTelefono,
        creado: fechaCorta(detalle.creadoEn, ajustes.zonaHoraria),
        sucursal: { nombre: detalle.sucursal, direccion: ficha?.direccion ?? null, horario: ficha?.horario ?? null },
        lineas: detalle.lineas.map((linea) => ({
          producto: linea.producto,
          sku: linea.sku,
          identificador: linea.identificador,
          cantidad: linea.cantidad,
          precioUnitario: formatearUsd(linea.precioUnitario),
          subtotal: formatearUsd(linea.subtotal),
        })),
        total: formatearUsd(detalle.total),
        historial: detalle.historial.map((cambio) => ({
          etiqueta: detalle.vencido && cambio.a === estadoDePedidoCancelado ? etiquetaDePedidoVencido : (etiquetasDeEstadoDePedido[cambio.a] ?? cambio.a),
          cuando: fechaCorta(cambio.creadoEn, ajustes.zonaHoraria),
          autor: cambio.autor ?? "Sistema",
          motivo: cambio.motivo,
        })),
        acciones,
        notaDeCancelacion: estadosQueExigenMotivoAlCancelar.includes(detalle.estado) && !acciones.some((accion) => accion.a === estadoDePedidoCancelado) ? notaDeSucursalSinCancelar : null,
      },
    };
  },
});

/** Pedidos · Ver los productos que puedo ofrecer en un pedido nuevo de una sucursal mía */
export const productosParaPedido = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: (entrada) => [entrada.sucursalId],
  entrada: z.object({ sucursalId: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const productos = await productosVendibles(db, entrada.sucursalId, new Date());
    return {
      ok: true,
      datos: productos.map((p) => ({
        id: p.id,
        sku: p.sku,
        nombre: p.nombre,
        categoria: p.categoria,
        tipo: p.rastreo === "por_unidad" ? ("unidad" as const) : ("cantidad" as const),
        precio: formatearUsd(centavos(p.precioCentavos)),
        disponible: p.disponible,
        unidades: p.rastreo === "por_unidad" ? p.unidades : [],
      })),
    };
  },
});

/** Inventario · Ver una fila por producto con lo disponible en cada una de mis sucursales */
export const inventarioPorProducto = definirAccion({
  roles: ["dueno", "sucursal"],
  sucursales: "filtra_por_usuario",
  entrada: z.object({}),
  async ejecutar({ usuario, db }) {
    const alcance = usuario.rol === "dueno" ? "todas" : usuario.sucursalesIds;
    const [existencias, sucursales, todas, fotoDe] = await Promise.all([
      consultarExistencias(db, alcance, new Date()),
      listarSucursales(db, alcance),
      listarSucursales(db, "todas"),
      fotoPrincipalPorSku(db),
    ]);
    const ajustes = await ajustesDelPanelDelComercio(db);
    return {
      ok: true,
      datos: {
        destinos: todas.map((sucursal) => ({ id: sucursal.id, nombre: sucursal.nombre })),
        umbral: ajustes.umbralPorAgotarse,
        iconos: ajustes.iconosDeCategoria,
        sucursales: sucursales.map((sucursal) => ({ id: sucursal.id, nombre: sucursal.nombre, corto: sucursal.codigo.slice(0, 3).toUpperCase() })),
        productos: agruparExistencias(existencias).map((producto) => ({ ...producto, foto: fotoDe(producto.sku) })),
      },
    };
  },
});
