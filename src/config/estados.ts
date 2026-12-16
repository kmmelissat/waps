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
