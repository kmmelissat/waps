import type { ReglasDeEntrega } from "@/dominio/entregas";
import { estadoDePedidoCancelado } from "./estados";

export const reglasDeEntrega: ReglasDeEntrega = {
  pendiente: "pendiente",
  asignada: "asignada",
  entregada: "entregada",
  delRepartidor: ["en_camino", "entregada", "fallida"],
  exigenMotivo: ["fallida"],
  exigenPedidoListo: ["en_camino", "entregada"],
  pedidoPorEntregar: "preparado",
  pedidoEntregado: "entregado",
  pedidoCancelado: estadoDePedidoCancelado,
  conPedidoCancelado: ["fallida", "cancelada"],
  conDireccionEditable: ["pendiente", "asignada", "fallida"],
  pedidosQueAdmitenEntrega: ["reservado", "pagado", "preparado"],
};

export const estadosDeEntregaTerminada: readonly string[] = ["entregada", "cancelada"];
export const estadosDeEntregaTerminadaParaElRepartidor: readonly string[] = ["entregada", "cancelada", "fallida"];
export const maximoDeEntregasTerminadas = 20;
export const largoMinimoDeDireccion = 5;
export const largoMaximoDeDireccion = 1300;
export const largoMaximoDeReferencia = 300;
export const largoMaximoDeMotivo = 300;

export const etiquetasDeEntrega: Readonly<Record<string, string>> = {
  pendiente: "Sin asignar",
  asignada: "Asignada",
  en_camino: "En camino",
  entregada: "Entregada",
  fallida: "No se pudo entregar",
  cancelada: "Cancelada",
};

export const textosDeAccionDeEntrega: Readonly<Record<string, { readonly boton: string; readonly confirmacion: string | null }>> = {
  en_camino: { boton: "Salir a entregar", confirmacion: null },
  entregada: { boton: "Marcar entregada", confirmacion: "El pedido queda entregado y el stock reservado sale del inventario." },
  fallida: { boton: "No se pudo entregar", confirmacion: "El pedido sigue preparado y se puede asignar de nuevo." },
  pendiente: { boton: "Quitar repartidor", confirmacion: null },
  cancelada: { boton: "Cancelar entrega", confirmacion: "Solo se cancela la entrega; el pedido no cambia." },
};

export const textosDeRechazoDeEntrega: Readonly<Record<string, string>> = {
  no_encontrado: "Ya no tienes esa entrega",
  transicion_no_permitida: "Ese cambio ya no se puede hacer con esta entrega",
  sin_permiso: "No tienes permiso para hacer este cambio",
  motivo_requerido: "Escribe qué pasó",
  reserva_no_vigente: "La reserva del pedido ya no está vigente",
  pedido_no_preparado: "El pedido todavía no está preparado",
  pedido_cancelado: "El pedido se canceló",
  repartidor_invalido: "Ese repartidor ya no está disponible",
  ya_tiene_entrega: "Ese pedido ya tiene entrega",
  pedido_no_admite_entrega: "A ese pedido ya no se le puede agregar entrega",
};

export const textosDeLaPantallaDeEntregas = {
  titulo: "Entregas",
  explicacion: "Asigna repartidor y sigue cada entrega a domicilio.",
  explicacionDelRepartidor: "Las entregas que te asignaron.",
  activas: "Por hacer",
  terminadas: "Terminadas",
  lista: "Entregas",
  vacioActivas: "No hay entregas por hacer.",
  vacioTerminadas: "Aún no hay entregas terminadas.",
  fallo: "No pudimos cargar las entregas. Intenta de nuevo en un momento.",
  agregar: "Agregar entrega a un pedido",
  pedido: "Pedido",
  direccion: "Dirección",
  referencia: "Referencia (opcional)",
  guardarEntrega: "Agregar entrega",
  cambiarDireccion: "Cambiar dirección",
  guardarDireccion: "Guardar dirección",
  repartidor: "Repartidor",
  elegirRepartidor: "Elige repartidor",
  asignar: "Asignar",
  sinRepartidores: "No hay repartidores activos.",
  motivo: "¿Qué pasó?",
  confirmar: "Confirmar",
  volver: "Volver",
  guardando: "Guardando…",
  llamar: "Llamar",
  seguimiento: "Ver seguimiento",
  copiarEnlace: "Copiar enlace",
  enlaceCopiado: "Enlace copiado",
  pedidoCancelado: "El pedido se canceló. No salgas con él.",
  pedidoYaEntregado: "El pedido ya figura como entregado.",
  esperaDePedido: "El pedido todavía no está preparado",
  fallido: "No se pudo completar la acción",
} as const;

export const textosDelSeguimientoDeEntrega = {
  titulo: "Tu entrega",
  pedido: "Pedido",
  repartidor: "Lo lleva",
  saleDe: "Sale desde",
  historial: "Historial",
  noEncontrada: "No encontramos esa entrega",
  fallo: "No pudimos cargar tu entrega. Intenta otra vez en un momento.",
  estadoDesconocido: "Estamos actualizando tu entrega",
} as const;

export const diasDeVigenciaDelEnlaceTerminado = 7;
