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

export const etiquetaDePedidoVencido = "Vencido";

export const filtrosDePedidos: readonly { readonly clave: string; readonly etiqueta: string; readonly estado: string | null; readonly vacio: string }[] = [
  { clave: "todos", etiqueta: "Todos", estado: null, vacio: "Aún no hay pedidos" },
  { clave: "por-pagar", etiqueta: "Por pagar", estado: "reservado", vacio: "No hay pedidos por pagar" },
  { clave: "pagados", etiqueta: "Pagados", estado: "pagado", vacio: "No hay pedidos pagados" },
  { clave: "preparados", etiqueta: "Preparados", estado: "preparado", vacio: "No hay pedidos preparados" },
  { clave: "entregados", etiqueta: "Entregados", estado: "entregado", vacio: "No hay pedidos entregados" },
  { clave: "cancelados", etiqueta: "Cancelados", estado: "cancelado", vacio: "No hay pedidos cancelados" },
];

export const etiquetasDeEstadoDePedido: Readonly<Record<string, string>> = {
  reservado: "Reservado",
  pagado: "Pagado",
  preparado: "Preparado",
  entregado: "Entregado",
  cancelado: "Cancelado",
};
