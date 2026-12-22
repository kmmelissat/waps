import type { MaquinaEstados } from "@/dominio/maquina-estados";
import type { ReglasDeCambioDePedido } from "@/dominio/permisos";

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
export const estadoDePedidoPagado = "pagado";
export const estadoDePedidoCancelado = "cancelado";
export const estadoDePedidoVencido = estadoDePedidoCancelado;
export const estadosDesdeLosQueSucursalPuedeCancelar: readonly string[] = [estadoDePedidoSinPagar];
export const estadosQueExigenMotivoAlCancelar: readonly string[] = ["pagado", "preparado"];
export const motivoDeVencimiento = "Venció el plazo";
export const motivoDeCancelacionDelCliente = "Cancelado por el cliente";

export const textosDeAccionDePedido: Readonly<Record<string, { readonly boton: string; readonly confirmacion: string | null }>> = {
  pagado: { boton: "Marcar pagado", confirmacion: "Pago simulado: el demo no cobra ni guarda datos de tarjeta." },
  preparado: { boton: "Preparar", confirmacion: null },
  entregado: { boton: "Entregar", confirmacion: "El stock reservado se descuenta del inventario." },
  cancelado: { boton: "Cancelar pedido", confirmacion: "Se liberan las unidades reservadas." },
};

export const avisoDeCancelarConPago = "El demo no maneja devoluciones de dinero. Cancelar solo libera las unidades; cualquier reembolso se hace aparte.";
export const notaDeSucursalSinCancelar = "Solo el dueño puede cancelar un pedido pagado o preparado.";

export const reglasDeCambioDePedido: ReglasDeCambioDePedido = {
  cancelado: estadoDePedidoCancelado,
  cancelablesPorSucursal: estadosDesdeLosQueSucursalPuedeCancelar,
  exigenMotivo: estadosQueExigenMotivoAlCancelar,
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

export const estadoDeCargaBorrador = "borrador";
export const estadoDeCargaAplicada = "aplicada";
export const estadoDeCargaDescartada = "descartada";

export const estadosDeCarga: MaquinaEstados = {
  inicial: estadoDeCargaBorrador,
  transiciones: {
    [estadoDeCargaBorrador]: [estadoDeCargaAplicada, estadoDeCargaDescartada],
    [estadoDeCargaAplicada]: [],
    [estadoDeCargaDescartada]: [],
  },
};

export const estadoDePropuestaAbierta = "propuesta";
export const estadoDePropuestaAprobada = "aprobada";
export const estadoDePropuestaEjecutada = "ejecutada";
export const estadoDePropuestaRechazada = "rechazada";
export const estadoDePropuestaVencida = "vencida";
export const estadoDePropuestaFallida = "fallida";
export const horasDeVigenciaDePropuesta = 48;

export const estadosDePropuesta: MaquinaEstados = {
  inicial: estadoDePropuestaAbierta,
  transiciones: {
    [estadoDePropuestaAbierta]: [estadoDePropuestaAprobada, estadoDePropuestaRechazada, estadoDePropuestaVencida],
    [estadoDePropuestaAprobada]: [estadoDePropuestaEjecutada, estadoDePropuestaFallida],
    [estadoDePropuestaEjecutada]: [],
    [estadoDePropuestaRechazada]: [],
    [estadoDePropuestaVencida]: [],
    [estadoDePropuestaFallida]: [],
  },
};

export const estadoDeOrdenPedida = "pedida";
export const estadoDeOrdenRecibida = "recibida";
export const estadoDeOrdenCancelada = "cancelada";

export const estadosDeOrdenDeCompra: MaquinaEstados = {
  inicial: estadoDeOrdenPedida,
  transiciones: {
    [estadoDeOrdenPedida]: [estadoDeOrdenRecibida, estadoDeOrdenCancelada],
    [estadoDeOrdenRecibida]: [],
    [estadoDeOrdenCancelada]: [],
  },
};

export const etiquetasDeEntregaParaElCliente: Readonly<Record<string, string>> = {
  pendiente: "Preparando tu entrega",
  asignada: "Repartidor asignado",
  en_camino: "En camino",
  entregada: "Entregada",
  fallida: "No pudimos entregar",
  cancelada: "Cancelada",
};

export const etiquetaDePedidoVencido = "Vencido";

export const estadosDeLaLineaDePasos: readonly string[] = ["reservado", "pagado", "preparado", "entregado"];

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
