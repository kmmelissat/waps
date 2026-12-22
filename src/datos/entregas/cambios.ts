import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { reglasDeEntrega as reglas } from "@/config/entregas";
import { estadosDeEntrega } from "@/config/estados";
import { accionesDeEntrega, pedidoListoParaSalir, sePuedeAsignar, sePuedeCambiarDireccion, type SituacionDeEntrega } from "@/dominio/entregas";
import { transicionPermitida } from "@/dominio/maquina-estados";
import { puedeOperarEnSucursal, type UsuarioConAlcance } from "@/dominio/permisos";
import type { Ejecutor, Transaccion } from "../cliente";
import { entrega, pedido, transicionDeEstado, usuario } from "../esquema";
import { cambiarEstadoDeEntrega, cambiarEstadoDePedido, guardarDatosDeEntrega } from "../pedidos/cambiar-estado";

export interface PersonaDeEntregas extends UsuarioConAlcance {
  readonly id: string;
}

export type MotivoDeRechazoDeEntrega =
  | "no_encontrado"
  | "transicion_no_permitida"
  | "sin_permiso"
  | "motivo_requerido"
  | "reserva_no_vigente"
  | "pedido_no_preparado"
  | "pedido_cancelado"
  | "repartidor_invalido"
  | "ya_tiene_entrega"
  | "pedido_no_admite_entrega";

export type ResultadoDeEntrega = { readonly ok: true } | { readonly ok: false; readonly motivo: MotivoDeRechazoDeEntrega };

const hecho = { ok: true } as const;
const rechazo = (motivo: MotivoDeRechazoDeEntrega) => ({ ok: false, motivo }) as const;

function referenciaLimpia(referencia: string | null | undefined): string | null {
  const limpia = referencia?.trim() ?? "";
  return limpia === "" ? null : limpia;
}

interface Bloqueada {
  readonly pedidoId: string;
  readonly situacion: SituacionDeEntrega;
}

async function bloquear(tx: Transaccion, entregaId: string, persona: PersonaDeEntregas): Promise<Bloqueada | null> {
  const [referencia] = await tx.select({ pedidoId: entrega.pedidoId }).from(entrega).where(eq(entrega.id, entregaId));
  if (referencia === undefined) {
    return null;
  }
  const [delPedido] = await tx
    .select({ estado: pedido.estado, sucursalId: pedido.sucursalId })
    .from(pedido)
    .where(eq(pedido.id, referencia.pedidoId))
    .for("update");
  const [actual] = await tx.select({ estado: entrega.estado, repartidorId: entrega.repartidorId }).from(entrega).where(eq(entrega.id, entregaId)).for("update");
  if (delPedido === undefined || actual === undefined) {
    return null;
  }
  const esSuRepartidor = actual.repartidorId === persona.id;
  const tieneAcceso = persona.rol === "repartidor" ? esSuRepartidor : puedeOperarEnSucursal(persona, delPedido.sucursalId);
  if (!tieneAcceso) {
    return null;
  }
  return {
    pedidoId: referencia.pedidoId,
    situacion: { rol: persona.rol, estado: actual.estado, estadoDePedido: delPedido.estado, esSuRepartidor },
  };
}

async function moverEntrega(tx: Transaccion, entregaId: string, a: string, usuarioId: string, motivo?: string): Promise<void> {
  const cambio = await cambiarEstadoDeEntrega(tx, { id: entregaId, a, usuarioId, ...(motivo === undefined ? {} : { motivo }) });
  if (!cambio.ok) {
    throw new Error(`No se pudo pasar la entrega ${entregaId} a ${a}: ${cambio.motivo}`);
  }
}

/** Entregas · Asignar un repartidor activo a una entrega pendiente o fallida */
export async function asignarRepartidor(
  ejecutor: Ejecutor,
  datos: { readonly entregaId: string; readonly repartidorId: string; readonly persona: PersonaDeEntregas },
): Promise<ResultadoDeEntrega> {
  return ejecutor.transaction(async (tx) => {
    const bloqueada = await bloquear(tx, datos.entregaId, datos.persona);
    if (bloqueada === null) {
      return rechazo("no_encontrado");
    }
    if (datos.persona.rol === "repartidor") {
      return rechazo("sin_permiso");
    }
    if (bloqueada.situacion.estadoDePedido === reglas.pedidoCancelado) {
      return rechazo("pedido_cancelado");
    }
    if (!sePuedeAsignar(bloqueada.situacion, estadosDeEntrega, reglas)) {
      return rechazo("transicion_no_permitida");
    }
    const [elegido] = await tx
      .select({ id: usuario.id })
      .from(usuario)
      .where(and(eq(usuario.id, datos.repartidorId), eq(usuario.rol, "repartidor"), eq(usuario.activo, true)));
    if (elegido === undefined) {
      return rechazo("repartidor_invalido");
    }
    await moverEntrega(tx, datos.entregaId, reglas.asignada, datos.persona.id);
    await guardarDatosDeEntrega(tx, datos.entregaId, { repartidorId: elegido.id });
    return hecho;
  });
}

function porQueNoSePuede(situacion: SituacionDeEntrega, a: string): MotivoDeRechazoDeEntrega {
  if (!transicionPermitida(estadosDeEntrega, situacion.estado, a) || a === reglas.asignada) {
    return "transicion_no_permitida";
  }
  if (situacion.rol === "repartidor" && !reglas.delRepartidor.includes(a)) {
    return "sin_permiso";
  }
  if (situacion.estadoDePedido === reglas.pedidoCancelado) {
    return "pedido_cancelado";
  }
  return reglas.exigenPedidoListo.includes(a) && !pedidoListoParaSalir(situacion.estadoDePedido, reglas) ? "pedido_no_preparado" : "transicion_no_permitida";
}

/** Entregas · Pasar una entrega a otro estado; al entregarla, el pedido queda entregado en la misma transacción */
export async function cambiarEntrega(
  ejecutor: Ejecutor,
  datos: { readonly entregaId: string; readonly a: string; readonly motivo?: string; readonly persona: PersonaDeEntregas },
): Promise<ResultadoDeEntrega> {
  return ejecutor.transaction(async (tx) => {
    const bloqueada = await bloquear(tx, datos.entregaId, datos.persona);
    if (bloqueada === null) {
      return rechazo("no_encontrado");
    }
    const accion = accionesDeEntrega(bloqueada.situacion, estadosDeEntrega, reglas).find((candidata) => candidata.a === datos.a);
    if (accion === undefined) {
      return rechazo(porQueNoSePuede(bloqueada.situacion, datos.a));
    }
    const motivo = datos.motivo?.trim() ?? "";
    if (accion.motivo === "obligatorio" && motivo === "") {
      return rechazo("motivo_requerido");
    }
    if (datos.a === reglas.entregada && bloqueada.situacion.estadoDePedido === reglas.pedidoPorEntregar) {
      const delPedido = await cambiarEstadoDePedido(tx, {
        id: bloqueada.pedidoId,
        a: reglas.pedidoEntregado,
        usuarioId: datos.persona.id,
        soloDesde: [reglas.pedidoPorEntregar],
      });
      if (!delPedido.ok) {
        return rechazo(delPedido.motivo === "reserva_no_vigente" ? "reserva_no_vigente" : "transicion_no_permitida");
      }
    }
    await moverEntrega(tx, datos.entregaId, datos.a, datos.persona.id, motivo === "" ? undefined : motivo);
    if (datos.a === reglas.pendiente) {
      await guardarDatosDeEntrega(tx, datos.entregaId, { repartidorId: null });
    }
    return hecho;
  });
}

/** Entregas · Corregir la dirección de una entrega antes de que salga */
export async function cambiarDireccion(
  ejecutor: Ejecutor,
  datos: { readonly entregaId: string; readonly direccion: string; readonly referencia?: string | null | undefined; readonly persona: PersonaDeEntregas },
): Promise<ResultadoDeEntrega> {
  return ejecutor.transaction(async (tx) => {
    const bloqueada = await bloquear(tx, datos.entregaId, datos.persona);
    if (bloqueada === null) {
      return rechazo("no_encontrado");
    }
    if (!sePuedeCambiarDireccion(bloqueada.situacion, reglas)) {
      return rechazo(datos.persona.rol === "repartidor" ? "sin_permiso" : "transicion_no_permitida");
    }
    await guardarDatosDeEntrega(tx, datos.entregaId, { direccion: datos.direccion.trim(), referencia: referenciaLimpia(datos.referencia) });
    return hecho;
  });
}

/** Entregas · Agregar la entrega a domicilio de un pedido abierto que no la tenía */
export async function crearEntrega(
  ejecutor: Ejecutor,
  datos: { readonly pedidoId: string; readonly direccion: string; readonly referencia?: string | null | undefined; readonly persona: PersonaDeEntregas },
): Promise<ResultadoDeEntrega> {
  return ejecutor.transaction(async (tx) => {
    const [delPedido] = await tx
      .select({ estado: pedido.estado, sucursalId: pedido.sucursalId })
      .from(pedido)
      .where(eq(pedido.id, datos.pedidoId))
      .for("update");
    if (delPedido === undefined || !puedeOperarEnSucursal(datos.persona, delPedido.sucursalId)) {
      return rechazo("no_encontrado");
    }
    if (!reglas.pedidosQueAdmitenEntrega.includes(delPedido.estado)) {
      return rechazo("pedido_no_admite_entrega");
    }
    const [creada] = await tx
      .insert(entrega)
      .values({
        pedidoId: datos.pedidoId,
        direccion: datos.direccion.trim(),
        referencia: referenciaLimpia(datos.referencia),
        estado: estadosDeEntrega.inicial,
        tokenDeSeguimiento: randomBytes(32).toString("base64url"),
      })
      .onConflictDoNothing({ target: entrega.pedidoId })
      .returning({ id: entrega.id });
    if (creada === undefined) {
      return rechazo("ya_tiene_entrega");
    }
    await tx.insert(transicionDeEstado).values({ entidad: "entrega", entidadId: creada.id, de: null, a: estadosDeEntrega.inicial, usuarioId: datos.persona.id });
    return hecho;
  });
}
