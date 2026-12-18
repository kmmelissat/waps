export const textosDeRechazo: Readonly<Record<string, string>> = {
  sin_stock: "No hay existencias suficientes",
  no_disponible: "Ese equipo ya no está disponible",
  no_encontrado: "Pedido no encontrado",
  transicion_no_permitida: "Ese cambio ya no se puede hacer con este pedido",
  reserva_no_vigente: "La reserva venció; el pedido ya no se puede completar",
  pedido_vacio: "El pedido no tiene productos",
  linea_invalida: "Una línea del pedido no es válida",
  identificador_invalido: "El IMEI no es válido",
  rastreo_incorrecto: "El producto se maneja de otra forma",
  mismo_origen_y_destino: "El origen y el destino son la misma sucursal",
  sin_permiso: "No tienes permiso para hacer este cambio",
  motivo_requerido: "Escribe el motivo de la cancelación",
};

export const textoDeRechazoDesconocido = "No se pudo completar la acción";
