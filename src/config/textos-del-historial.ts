export const tiposDeHistorial = ["entrada", "salida", "traslado", "ajuste", "pedido", "entrega", "agente", "compra", "carga"] as const;
export type TipoDeHistorial = (typeof tiposDeHistorial)[number];

export const etiquetasDeTipoDeHistorial: Readonly<Record<string, string>> = {
  entrada: "Entrada",
  salida: "Salida",
  traslado: "Traslado",
  ajuste: "Ajuste",
  pedido: "Pedido",
  entrega: "Entrega",
  agente: "Agente",
  compra: "Orden de compra",
  carga: "Carga inicial",
};

export const textosDeLaPantallaDeHistorial = {
  titulo: "Historial",
  explicacion: "Cada movimiento de inventario, cambio de pedido y decisión del agente, con quién, cuándo y por qué.",
  desde: "Desde",
  hasta: "Hasta",
  sucursal: "Sucursal",
  usuario: "Usuario",
  tipo: "Tipo",
  todas: "Todas",
  todos: "Todos",
  filtrar: "Filtrar",
  limpiar: "Quitar filtros",
  vacio: "No hay movimientos con estos filtros.",
  fallo: "No se pudo cargar el historial. Intenta de nuevo.",
  sinAcceso: "Solo el dueño puede ver el historial.",
  sinAutor: "Sin registro",
  sinMotivo: "Sin motivo registrado",
  verMas: "Ver más antiguos",
  etiquetaDeLaLista: "Historial de cambios",
} as const;
