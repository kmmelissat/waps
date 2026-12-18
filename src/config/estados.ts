import type { MaquinaEstados } from "@/dominio/maquina-estados";

export const estadosDePedido: MaquinaEstados = {
  inicial: "reservado",
  transiciones: {
    reservado: ["pagado", "cancelado"],
    pagado: ["preparado", "cancelado"],
    preparado: ["entregado", "cancelado"],
    entregado: [],
    cancelado: [],
  },
};

export type EfectoEnReservas = "liberar" | "consumir";

export const efectoDePedidoEnReservas: Readonly<Record<string, EfectoEnReservas>> = {
  cancelado: "liberar",
  entregado: "consumir",
};

export const estadoDePedidoSinPagar = "reservado";
export const estadoDePedidoCancelado = "cancelado";
export const estadoDePedidoVencido = estadoDePedidoCancelado;
export const estadosDesdeLosQueSucursalPuedeCancelar: readonly string[] = [estadoDePedidoSinPagar];

export const estadosDeEntrega: MaquinaEstados = {
  inicial: "pendiente",
  transiciones: {
    pendiente: ["asignada", "cancelada"],
    asignada: ["en_camino", "pendiente", "cancelada"],
    en_camino: ["entregada", "fallida"],
    fallida: ["asignada", "cancelada"],
    entregada: [],
    cancelada: [],
  },
};

export const etiquetasDeEstadoDePedido: Readonly<Record<string, string>> = {
  reservado: "Reservado",
  pagado: "Pagado",
  preparado: "Preparado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};
