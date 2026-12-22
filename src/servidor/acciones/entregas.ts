"use server";
import { z } from "zod";
import {
  estadosDeEntregaTerminada,
  estadosDeEntregaTerminadaParaElRepartidor,
  etiquetasDeEntrega,
  largoMaximoDeDireccion,
  largoMaximoDeMotivo,
  largoMaximoDeReferencia,
  largoMinimoDeDireccion,
  maximoDeEntregasTerminadas,
  reglasDeEntrega as reglas,
  textosDeAccionDeEntrega,
  textosDeLaPantallaDeEntregas as textos,
  textosDelSeguimientoDeEntrega,
} from "@/config/entregas";
import { estadosDeEntrega, etiquetasDeEntregaParaElCliente, etiquetasDeEstadoDePedido } from "@/config/estados";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { asignarRepartidor, cambiarDireccion, cambiarEntrega, crearEntrega, type ResultadoDeEntrega } from "@/datos/entregas/cambios";
import { listarEntregas, listarPedidosSinEntrega, listarRepartidores, seguimientoPorToken, type FilaDeEntrega } from "@/datos/entregas/consultas";
import { accionesDeEntrega, esperaQueElPedidoEsteListo, sePuedeAsignar, sePuedeCambiarDireccion } from "@/dominio/entregas";
import { fechaCorta } from "@/dominio/panel";
import type { SesionUsuario } from "../auth";
import { definirAccion, definirAccionPublica, todosLosRolesDelComercio, type ResultadoDeAccion } from "../definir-accion";
import { dentroDelLimite } from "../limites";

const rolesDeTienda = ["dueno", "sucursal"] as const;
const direccion = z.string().trim().min(largoMinimoDeDireccion, "Escribe la dirección completa").max(largoMaximoDeDireccion);
const referencia = z.string().trim().max(largoMaximoDeReferencia).optional();

function respuesta<Datos>(resultado: ResultadoDeEntrega, datos: Datos): ResultadoDeAccion<Datos> {
  return resultado.ok ? { ok: true, datos } : { ok: false, error: "rechazado", detalle: resultado.motivo };
}

function avisoDe(fila: FilaDeEntrega, esperaPedido: boolean): string | null {
  if (estadosDeEntregaTerminada.includes(fila.estado)) return null;
  if (fila.estadoDePedido === reglas.pedidoCancelado) return textos.pedidoCancelado;
  if (fila.estadoDePedido === reglas.pedidoEntregado) return textos.pedidoYaEntregado;
  return esperaPedido ? textos.esperaDePedido : null;
}

function paraMostrar(fila: FilaDeEntrega, usuario: SesionUsuario) {
  const esRepartidor = usuario.rol === "repartidor";
  const oculta = esRepartidor && estadosDeEntregaTerminadaParaElRepartidor.includes(fila.estado);
  const situacion = { rol: usuario.rol, estado: fila.estado, estadoDePedido: fila.estadoDePedido, esSuRepartidor: fila.repartidorId === usuario.id };
  return {
    id: fila.id,
    estado: fila.estado,
    etiqueta: etiquetasDeEntrega[fila.estado] ?? fila.estado,
    codigo: fila.codigo,
    pedidoId: esRepartidor ? null : fila.pedidoId,
    estadoDePedido: etiquetasDeEstadoDePedido[fila.estadoDePedido] ?? fila.estadoDePedido,
    cliente: fila.cliente,
    telefono: oculta ? null : fila.telefono,
    direccion: oculta ? null : fila.direccion,
    referencia: oculta ? null : fila.referencia,
    sucursal: fila.sucursal,
    repartidorId: fila.repartidorId,
    repartidor: fila.repartidor,
    enlace: esRepartidor ? null : `/entregas/seguimiento/${fila.token}`,
    sePuedeAsignar: sePuedeAsignar(situacion, estadosDeEntrega, reglas),
    sePuedeCambiarDireccion: sePuedeCambiarDireccion(situacion, reglas),
    aviso: avisoDe(fila, esperaQueElPedidoEsteListo(situacion, estadosDeEntrega, reglas)),
    acciones: accionesDeEntrega(situacion, estadosDeEntrega, reglas).map((accion) => ({
      ...accion,
      boton: textosDeAccionDeEntrega[accion.a]?.boton ?? accion.a,
      confirmacion: textosDeAccionDeEntrega[accion.a]?.confirmacion ?? null,
    })),
  };
}

/** Entregas · Ver las entregas que me tocan, listas para mostrar */
export const entregasDelPanel = definirAccion({
  roles: todosLosRolesDelComercio,
  sucursales: "filtra_por_usuario",
  entrada: z.object({ vista: z.enum(["activas", "terminadas"]).default("activas") }),
  async ejecutar({ usuario, entrada, db }) {
    const esRepartidor = usuario.rol === "repartidor";
    const alcance = usuario.rol === "dueno" ? ("todas" as const) : usuario.sucursalesIds;
    const filas = await listarEntregas(db, { de: esRepartidor ? { repartidorId: usuario.id } : { sucursales: alcance }, ahora: new Date() });
    const cerradas = esRepartidor ? estadosDeEntregaTerminadaParaElRepartidor : estadosDeEntregaTerminada;
    const terminadas = entrada.vista === "terminadas";
    const elegidas = filas.filter((fila) => cerradas.includes(fila.estado) === terminadas);
    const visibles = terminadas
      ? [...elegidas].sort((a, b) => b.actualizadoEn.getTime() - a.actualizadoEn.getTime()).slice(0, maximoDeEntregasTerminadas)
      : elegidas;
    const [repartidores, pedidosSinEntrega] = esRepartidor ? [[], []] : await Promise.all([listarRepartidores(db), listarPedidosSinEntrega(db, alcance)]);
    return {
      ok: true,
      datos: {
        esRepartidor,
        entregas: visibles.map((fila) => paraMostrar(fila, usuario)),
        repartidores,
        pedidosSinEntrega: pedidosSinEntrega.map((p) => ({
          id: p.id,
          texto: `${p.codigo} · ${p.cliente} · ${etiquetasDeEstadoDePedido[p.estado] ?? p.estado}`,
        })),
      },
    };
  },
});

/** Entregas · Agregar entrega a domicilio a un pedido de mis sucursales */
export const agregarEntrega = definirAccion({
  roles: rolesDeTienda,
  sucursales: "filtra_por_usuario",
  entrada: z.object({ pedidoId: z.uuid(), direccion, referencia }),
  async ejecutar({ usuario, entrada, db }) {
    const persona = { id: usuario.id, rol: usuario.rol, sucursalesIds: usuario.sucursalesIds };
    return respuesta(await crearEntrega(db, { ...entrada, persona }), null);
  },
});

/** Entregas · Asignar repartidor a una entrega de mis sucursales */
export const asignarRepartidorDeEntrega = definirAccion({
  roles: rolesDeTienda,
  sucursales: "filtra_por_usuario",
  entrada: z.object({ entregaId: z.uuid(), repartidorId: z.uuid() }),
  async ejecutar({ usuario, entrada, db }) {
    const persona = { id: usuario.id, rol: usuario.rol, sucursalesIds: usuario.sucursalesIds };
    return respuesta(await asignarRepartidor(db, { ...entrada, persona }), null);
  },
});

/** Entregas · Cambiar la dirección de una entrega de mis sucursales */
export const cambiarDireccionDeEntrega = definirAccion({
  roles: rolesDeTienda,
  sucursales: "filtra_por_usuario",
  entrada: z.object({ entregaId: z.uuid(), direccion, referencia }),
  async ejecutar({ usuario, entrada, db }) {
    const persona = { id: usuario.id, rol: usuario.rol, sucursalesIds: usuario.sucursalesIds };
    return respuesta(await cambiarDireccion(db, { ...entrada, persona }), null);
  },
});

/** Entregas · Avanzar, fallar o cancelar una entrega */
export const cambiarEstadoDeLaEntrega = definirAccion({
  roles: todosLosRolesDelComercio,
  sucursales: "filtra_por_usuario",
  entrada: z.object({ entregaId: z.uuid(), a: z.string().min(1), motivo: z.string().max(largoMaximoDeMotivo).optional() }),
  async ejecutar({ usuario, entrada, db }) {
    const resultado = await cambiarEntrega(db, {
      entregaId: entrada.entregaId,
      a: entrada.a,
      ...(entrada.motivo === undefined ? {} : { motivo: entrada.motivo }),
      persona: { id: usuario.id, rol: usuario.rol, sucursalesIds: usuario.sucursalesIds },
    });
    return respuesta(resultado, { estado: entrada.a });
  },
});

/** Entregas · Ver en qué va mi entrega con el enlace que me compartieron, sin iniciar sesión */
export const seguimientoDeEntrega = definirAccionPublica({
  entrada: z.object({ token: z.string().min(20).max(100) }),
  async ejecutar({ entrada, db }) {
    if (!(await dentroDelLimite("leer"))) {
      return { ok: false, error: "rechazado", detalle: "demasiados_intentos" };
    }
    const vista = await seguimientoPorToken(db, entrada.token, new Date());
    if (vista === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const { zonaHoraria } = await ajustesDelPanelDelComercio(db);
    return {
      ok: true,
      datos: {
        codigo: vista.codigo,
        etiqueta: etiquetasDeEntregaParaElCliente[vista.estado] ?? textosDelSeguimientoDeEntrega.estadoDesconocido,
        terminada: estadosDeEntregaTerminada.includes(vista.estado),
        sucursal: vista.sucursal,
        repartidor: vista.repartidor?.split(" ")[0] ?? null,
        historial: vista.historial.map((cambio) => ({
          etiqueta: etiquetasDeEntregaParaElCliente[cambio.a] ?? textosDelSeguimientoDeEntrega.estadoDesconocido,
          fecha: fechaCorta(cambio.creadoEn, zonaHoraria),
        })),
      },
    };
  },
});
