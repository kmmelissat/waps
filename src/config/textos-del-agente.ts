export const textosDeLaPantallaDelAgente = {
  titulo: "Agente",
  explicacion: "Lo que el agente revisó y te propone. Nada se hace hasta que lo apruebas.",
  abiertas: "Por decidir",
  recientes: "Decididas",
  vacioAbiertas: "No hay propuestas por decidir. El agente avisará cuando encuentre algo.",
  vacioRecientes: "Todavía no has decidido ninguna propuesta.",
  fallo: "No pudimos cargar las propuestas. Intenta de nuevo.",
  sinAcceso: "Solo el dueño puede ver las propuestas del agente.",
  porque: "Por qué",
  vence: "Vence",
  decidida: "Decidida",
  aprobar: "Aprobar",
  rechazar: "Rechazar",
  descartar: "Descartar aviso",
  guardando: "Guardando…",
  volver: "Volver",
  confirmarTitulo: "¿Aprobar esta propuesta?",
  repetida: "Ya estaba decidida: no se hizo nada de nuevo.",
} as const;

export const etiquetasDeTipoDePropuesta: Readonly<Record<string, string>> = {
  compra: "Compra",
  traslado: "Traslado",
  aviso: "Aviso",
  cancelar_pedido: "Cancelar pedido",
  reasignar_entrega: "Reasignar entrega",
};

export const etiquetasDeEstadoDePropuesta: Readonly<Record<string, string>> = {
  propuesta: "Por decidir",
  aprobada: "Aprobada",
  ejecutada: "Aprobada y hecha",
  rechazada: "Rechazada",
  vencida: "Vencida",
  fallida: "No se pudo hacer",
};

export const consecuenciaDeAprobar: Readonly<Record<string, string>> = {
  compra: "Se registra una orden de compra interna. La compra con el proveedor la haces tú fuera de la app.",
  traslado: "El stock se mueve ahora mismo entre las dos sucursales, si todavía alcanza.",
};

export const textosDeRechazoDePropuesta: Readonly<Record<string, string>> = {
  no_encontrado: "No encontramos esa propuesta",
  transicion_no_permitida: "Esa propuesta ya no se puede decidir",
  sin_permiso: "No tienes permiso para decidir propuestas",
  sin_stock: "El stock cambió y ya no alcanza",
  ya_aplicada: "Esta propuesta ya estaba aprobada: no se hizo nada de nuevo",
};

export const textoDeRechazoDePropuestaDesconocido = "No se pudo completar la acción";
