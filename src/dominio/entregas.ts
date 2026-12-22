import type { MaquinaEstados } from "./maquina-estados";
import type { Rol } from "./tipos";

export interface ReglasDeEntrega {
  readonly pendiente: string;
  readonly asignada: string;
  readonly entregada: string;
  readonly delRepartidor: readonly string[];
  readonly exigenMotivo: readonly string[];
  readonly exigenPedidoListo: readonly string[];
  readonly pedidoPorEntregar: string;
  readonly pedidoEntregado: string;
  readonly pedidoCancelado: string;
  readonly conPedidoCancelado: readonly string[];
  readonly conDireccionEditable: readonly string[];
  readonly pedidosQueAdmitenEntrega: readonly string[];
}

export interface SituacionDeEntrega {
  readonly rol: Rol;
  readonly estado: string;
  readonly estadoDePedido: string;
  readonly esSuRepartidor: boolean;
}

export interface AccionDeEntrega {
  readonly a: string;
  readonly motivo: "sin" | "obligatorio";
}

/** Entregas · Dejar la referencia sin espacios sobrantes, o sin referencia si queda vacía */
export function limpiarReferencia(referencia: string | null | undefined): string | null {
  const limpia = referencia?.trim() ?? "";
  return limpia === "" ? null : limpia;
}

/** Entregas · Saber si el pedido ya permite salir a entregarlo o darlo por entregado */
export function pedidoListoParaSalir(estadoDePedido: string, reglas: ReglasDeEntrega): boolean {
  return estadoDePedido === reglas.pedidoPorEntregar || estadoDePedido === reglas.pedidoEntregado;
}

function destinosDelRol(situacion: SituacionDeEntrega, maquina: MaquinaEstados, reglas: ReglasDeEntrega): readonly string[] {
  const destinos = (maquina.transiciones[situacion.estado] ?? []).filter((destino) => destino !== reglas.asignada);
  if (situacion.rol !== "repartidor") {
    return destinos;
  }
  return situacion.esSuRepartidor ? destinos.filter((destino) => reglas.delRepartidor.includes(destino)) : [];
}

/** Entregas · Saber qué cambios de estado ofrecer a una persona en una entrega */
export function accionesDeEntrega(situacion: SituacionDeEntrega, maquina: MaquinaEstados, reglas: ReglasDeEntrega): AccionDeEntrega[] {
  return destinosDelRol(situacion, maquina, reglas)
    .filter((destino) => situacion.estadoDePedido !== reglas.pedidoCancelado || reglas.conPedidoCancelado.includes(destino))
    .filter((destino) => !reglas.exigenPedidoListo.includes(destino) || pedidoListoParaSalir(situacion.estadoDePedido, reglas))
    .map((a) => ({ a, motivo: reglas.exigenMotivo.includes(a) ? "obligatorio" : "sin" }));
}

/** Entregas · Saber si una entrega está detenida porque el pedido aún no está preparado */
export function esperaQueElPedidoEsteListo(situacion: SituacionDeEntrega, maquina: MaquinaEstados, reglas: ReglasDeEntrega): boolean {
  return (
    situacion.estadoDePedido !== reglas.pedidoCancelado &&
    !pedidoListoParaSalir(situacion.estadoDePedido, reglas) &&
    destinosDelRol(situacion, maquina, reglas).some((destino) => reglas.exigenPedidoListo.includes(destino))
  );
}

/** Entregas · Saber si una persona puede asignar repartidor a una entrega */
export function sePuedeAsignar(situacion: SituacionDeEntrega, maquina: MaquinaEstados, reglas: ReglasDeEntrega): boolean {
  return (
    situacion.rol !== "repartidor" &&
    situacion.estadoDePedido !== reglas.pedidoCancelado &&
    (maquina.transiciones[situacion.estado] ?? []).includes(reglas.asignada)
  );
}

/** Entregas · Saber si una persona puede cambiar la dirección de una entrega */
export function sePuedeCambiarDireccion(situacion: SituacionDeEntrega, reglas: ReglasDeEntrega): boolean {
  return situacion.rol !== "repartidor" && reglas.conDireccionEditable.includes(situacion.estado);
}
