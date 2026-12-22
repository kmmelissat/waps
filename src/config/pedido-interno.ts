export const canalesDePedidoInterno = ["whatsapp", "instagram", "mostrador", "telefono"] as const;
export const formasDePago = ["efectivo", "transferencia", "tarjeta", "otra"] as const;

export type CanalDePedido = (typeof canalesDePedidoInterno)[number];
export type FormaDePago = (typeof formasDePago)[number];

export const textosDeCanal: Readonly<Record<string, string>> = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  mostrador: "Mostrador",
  telefono: "Teléfono",
  tienda: "Tienda en línea",
};

export const textosDeFormaDePago: Readonly<Record<string, string>> = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
  otra: "Otra",
};

export const textosDeRechazoDeDescuento: Readonly<Record<string, string>> = {
  descuento_invalido: "El descuento no puede ser negativo",
  descuento_mayor_al_total: "El descuento no puede ser mayor al total del pedido",
  descuento_sin_motivo: "Escribe el motivo del descuento",
  pedido_no_editable: "Solo se puede editar un pedido que aún no está pagado",
};

export const largoMaximoDeMotivoDeDescuento = 200;
