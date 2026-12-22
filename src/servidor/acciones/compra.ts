"use server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  estadoDePedidoCancelado,
  estadoDePedidoPagado,
  estadoDePedidoSinPagar,
  estadosDeLaLineaDePasos,
  etiquetaDePedidoVencido,
  etiquetasDeEntregaParaElCliente,
  etiquetasDeEstadoDePedido,
  motivoDeCancelacionDelCliente,
} from "@/config/estados";
import { ajustesDelPanelDelComercio, horasParaPagarDelComercio } from "@/datos/comercio";
import { elegirUnidadDisponible } from "@/datos/inventario/consultas";
import { leerProductosDelCarrito } from "@/datos/inventario/catalogo";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { buscarPedidoParaSeguimiento, buscarPedidoPorClave, idDePedidoDeCliente, obtenerPedidoDeCliente } from "@/datos/pedidos/consultas";
import { crearPedido, type LineaSolicitada } from "@/datos/pedidos/crear";
import { vencerPedidosSegunPlazoDelComercio } from "@/datos/pedidos/vencer-sin-pagar";
import { escaparateDelComercio } from "@/datos/escaparate";
import { aplicarOfertasAlCarrito, evaluarCarrito } from "@/dominio/carrito";
import { validarDatosDeCompra } from "@/dominio/compra";
import { cantidadPositiva, centavos, formatearUsd } from "@/dominio/dinero";
import { fechaCorta, plazoRestante } from "@/dominio/panel";
import { normalizarCodigoDePedido, pasosDelSeguimiento, telefonosCoinciden } from "@/dominio/seguimiento";
import { definirAccionPublica } from "../definir-accion";
import { dentroDelLimite, dentroDelLimiteDe } from "../limites";

const intentosDeReserva = 3;
const codigoDelPedido = z.string().min(3).max(40);
const tokenDelPedido = z.string().min(20).max(100);

function generarToken(): string {
  return randomBytes(32).toString("base64url");
}

function esClaveRepetida(error: unknown): boolean {
  const codigo = (error as { code?: unknown }).code ?? (error as { cause?: { code?: unknown } }).cause?.code;
  return codigo === "23505";
}

const dinero = (valor: number) => formatearUsd(centavos(valor));

/** Compra · Crear el pedido de quien compra sin cuenta, reservar su stock y darle su enlace de seguimiento */
export const crearPedidoDeLaTienda = definirAccionPublica({
  entrada: z.object({
    clave: z.uuid(),
    lineas: z
      .array(z.object({ productoId: z.uuid(), cantidad: z.number().int().min(1).max(50) }))
      .min(1)
      .max(20),
    modalidad: z.enum(["recoger", "entrega"]),
    sucursalId: z.uuid().optional(),
    nombre: z.string().max(200),
    telefono: z.string().max(60),
    direccion: z.string().max(600).optional(),
    referencia: z.string().max(600).optional(),
  }),
  async ejecutar({ entrada, db }) {
    if (!(await dentroDelLimite("crear"))) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const validados = validarDatosDeCompra({
      nombre: entrada.nombre,
      telefono: entrada.telefono,
      modalidad: entrada.modalidad,
      direccion: entrada.direccion,
      referencia: entrada.referencia,
    });
    if (!validados.ok) {
      return { ok: false, error: "rechazado", detalle: "datos_invalidos" };
    }
    const datos = validados.datos;
    const previo = await buscarPedidoPorClave(db, entrada.clave);
    if (previo !== null) {
      return { ok: true, datos: previo };
    }
    const ids = [...new Set(entrada.lineas.map((linea) => linea.productoId))];
    for (let intento = 0; intento < intentosDeReserva; intento += 1) {
      const ahora = new Date();
      const [leidos, escaparate] = await Promise.all([leerProductosDelCarrito(db, ids, ahora), escaparateDelComercio(db)]);
      const sucursales = leidos.sucursales;
      const productos = aplicarOfertasAlCarrito(leidos.productos, escaparate.ofertas);
      const evaluado = evaluarCarrito(entrada.lineas, productos, sucursales.map((sucursal) => sucursal.id));
      if (!evaluado.puedeContinuar) {
        return { ok: false, error: "rechazado", detalle: "carrito_invalido" };
      }
      const sucursalId =
        entrada.modalidad === "entrega"
          ? evaluado.sucursalesConTodo[0]
          : evaluado.sucursalesConTodo.find((id) => id === entrada.sucursalId);
      if (sucursalId === undefined) {
        return { ok: false, error: "rechazado", detalle: "sucursal_invalida" };
      }
      const lineas: LineaSolicitada[] = [];
      let faltoUnaUnidad = false;
      for (const linea of evaluado.lineas) {
        if (productos.get(linea.productoId)?.porUnidad === true) {
          const unidadId = await elegirUnidadDisponible(db, linea.productoId, sucursalId);
          if (unidadId === null) {
            faltoUnaUnidad = true;
            break;
          }
          lineas.push({ tipo: "unidad", unidadId });
        } else {
          lineas.push({ tipo: "cantidad", productoId: linea.productoId, cantidad: cantidadPositiva(linea.cantidad) });
        }
      }
      if (faltoUnaUnidad) {
        continue;
      }
      const token = generarToken();
      try {
        const resultado = await crearPedido(db, {
          sucursalId,
          clienteNombre: datos.nombre,
          clienteTelefono: datos.telefono,
          creadoPorId: null,
          lineas,
          ahora,
          preciosDeOferta: new Map([...productos].map(([id, producto]) => [id, producto.precioCentavos])),
          claveDeCreacion: entrada.clave,
          tokenDeSeguimiento: token,
          ...(datos.direccion === null
            ? {}
            : { entrega: { direccion: datos.direccion, referencia: datos.referencia, token: generarToken() } }),
        });
        if (resultado.ok) {
          return { ok: true, datos: { codigo: resultado.codigo, token } };
        }
      } catch (error) {
        if (!esClaveRepetida(error)) {
          throw error;
        }
        const existente = await buscarPedidoPorClave(db, entrada.clave);
        if (existente !== null) {
          return { ok: true, datos: existente };
        }
        throw error;
      }
    }
    return { ok: false, error: "rechazado", detalle: "sin_stock" };
  },
});

/** Compra · Ver un pedido propio con el enlace que recibió quien compró */
export const pedidoDeLaTienda = definirAccionPublica({
  entrada: z.object({ codigo: codigoDelPedido, token: tokenDelPedido }),
  async ejecutar({ entrada, db }) {
    if (!(await dentroDelLimite("leer"))) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const ahora = new Date();
    const pedido = await obtenerPedidoDeCliente(db, { codigo: entrada.codigo, token: entrada.token, ahora });
    if (pedido === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const [ajustes, horasParaPagar] = await Promise.all([ajustesDelPanelDelComercio(db), horasParaPagarDelComercio(db)]);
    const ficha = ajustes.sucursales.find((sucursal) => sucursal.codigo === pedido.sucursal.codigo);
    const sinPagar = pedido.estado === estadoDePedidoSinPagar;
    return {
      ok: true,
      datos: {
        codigo: pedido.codigo,
        estado: pedido.estado,
        etiqueta: pedido.vencido ? etiquetaDePedidoVencido : (etiquetasDeEstadoDePedido[pedido.estado] ?? pedido.estado),
        vencido: pedido.vencido,
        cliente: pedido.clienteNombre,
        sucursal: { nombre: pedido.sucursal.nombre, direccion: ficha?.direccion ?? null, horario: ficha?.horario ?? null },
        entrega: pedido.entrega === null ? null : { direccion: pedido.entrega.direccion, referencia: pedido.entrega.referencia, estado: pedido.entrega.estado, etiqueta: etiquetasDeEntregaParaElCliente[pedido.entrega.estado] ?? pedido.entrega.estado },
        lineas: pedido.lineas.map((linea) => ({ nombre: linea.producto, cantidad: linea.cantidad, precio: dinero(linea.precioUnitario), subtotal: dinero(linea.subtotal) })),
        total: dinero(pedido.total),
        pasos:
          pedido.estado === estadoDePedidoCancelado
            ? []
            : pasosDelSeguimiento(pedido.estado, estadosDeLaLineaDePasos).map((paso) => ({
                etiqueta: etiquetasDeEstadoDePedido[paso.estado] ?? paso.estado,
                situacion: paso.situacion,
              })),
        plazo: sinPagar ? plazoRestante(pedido.creadoEn, ahora, horasParaPagar) : null,
        pagoSimulado: sinPagar && ajustes.pagosSimulados,
        historial: pedido.historial.map((cambio) => ({
          estado: cambio.a,
          etiqueta: pedido.vencido && cambio.a === estadoDePedidoCancelado ? etiquetaDePedidoVencido : (etiquetasDeEstadoDePedido[cambio.a] ?? cambio.a),
          fecha: fechaCorta(cambio.creadoEn, ajustes.zonaHoraria),
        })),
      },
    };
  },
});

/** Compra · Recuperar el enlace de un pedido propio con su código y el teléfono con el que se hizo */
export const buscarPedidoDeLaTienda = definirAccionPublica({
  entrada: z.object({ codigo: z.string().min(1).max(40), telefono: z.string().min(1).max(60) }),
  async ejecutar({ entrada, db }) {
    if (!(await dentroDelLimite("buscar"))) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const noEncontrado = { ok: false, error: "rechazado", detalle: "no_encontrado" } as const;
    const codigo = normalizarCodigoDePedido(entrada.codigo);
    if (!dentroDelLimiteDe("buscarPorCodigo", codigo)) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const encontrado = await buscarPedidoParaSeguimiento(db, codigo);
    if (encontrado?.telefono == null || !telefonosCoinciden(encontrado.telefono, entrada.telefono)) {
      return noEncontrado;
    }
    if (encontrado.token === null) {
      return noEncontrado;
    }
    return { ok: true, datos: { codigo, token: encontrado.token } };
  },
});

/** Compra · Confirmar el pago de prueba de un pedido propio, solo si el comercio lo tiene activo */
export const pagarPedidoDeLaTienda = definirAccionPublica({
  entrada: z.object({ codigo: codigoDelPedido, token: tokenDelPedido }),
  async ejecutar({ entrada, db }) {
    if (!(await dentroDelLimite("operar"))) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const id = await idDePedidoDeCliente(db, entrada.codigo, entrada.token);
    if (id === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const ajustes = await ajustesDelPanelDelComercio(db);
    if (!ajustes.pagosSimulados) {
      return { ok: false, error: "rechazado", detalle: "pago_no_disponible" };
    }
    await vencerPedidosSegunPlazoDelComercio(db, new Date());
    const resultado = await cambiarEstadoDePedido(db, { id, a: estadoDePedidoPagado, usuarioId: null, soloDesde: [estadoDePedidoSinPagar] });
    if (resultado.ok) {
      return { ok: true, datos: { estado: estadoDePedidoPagado } };
    }
    const actual = await obtenerPedidoDeCliente(db, { codigo: entrada.codigo, token: entrada.token, ahora: new Date() });
    if (actual?.estado === estadoDePedidoPagado) {
      return { ok: true, datos: { estado: estadoDePedidoPagado } };
    }
    return { ok: false, error: "rechazado", detalle: "no_se_puede_pagar" };
  },
});

/** Compra · Cancelar un pedido propio que todavía no se paga y liberar su stock */
export const cancelarPedidoDeLaTienda = definirAccionPublica({
  entrada: z.object({ codigo: codigoDelPedido, token: tokenDelPedido }),
  async ejecutar({ entrada, db }) {
    if (!(await dentroDelLimite("operar"))) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const id = await idDePedidoDeCliente(db, entrada.codigo, entrada.token);
    if (id === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    await vencerPedidosSegunPlazoDelComercio(db, new Date());
    const resultado = await cambiarEstadoDePedido(db, {
      id,
      a: estadoDePedidoCancelado,
      usuarioId: null,
      soloDesde: [estadoDePedidoSinPagar],
      motivo: motivoDeCancelacionDelCliente,
    });
    return resultado.ok ? { ok: true, datos: { estado: estadoDePedidoCancelado } } : { ok: false, error: "rechazado", detalle: "no_se_puede_cancelar" };
  },
});
