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
  revisarAhora: "Buscar propuestas nuevas",
  revisando: "Buscando…",
  revisionFallo: "No se pudo completar la búsqueda. Intenta de nuevo.",
  revisionSinCambios: "No hay propuestas nuevas.",
  asistenteDesconectado: "El asistente no está conectado, así que no puede responder preguntas. Las propuestas sí funcionan.",
  chatTitulo: "Pregunta al agente",
  chatAyuda: "Solo consulta existencias, pedidos atrasados, descuadres y propuestas. No cambia nada.",
  chatVacio: "Prueba con una de estas preguntas:",
  abrirAsistente: "Preguntar al agente",
  cerrarAsistente: "Cerrar",
  chatEtiqueta: "Tu pregunta",
  chatEnviar: "Enviar",
  chatPensando: "Pensando…",
  chatTuYo: "Tú",
  chatAgente: "Agente",
} as const;

export function textoDeRevision(datos: { readonly guardadas: number; readonly repetidas: number; readonly vencidas: number }): string {
  if (datos.guardadas === 0) {
    return textosDeLaPantallaDelAgente.revisionSinCambios;
  }
  return datos.guardadas === 1 ? "Hay 1 propuesta nueva." : `Hay ${datos.guardadas} propuestas nuevas.`;
}

export const textosDeRechazoDeLaRevision: Readonly<Record<string, string>> = {
  demasiadas_solicitudes: "Pediste muchas revisiones seguidas. Espera unos minutos e intenta de nuevo.",
  revision_en_curso: "Ya hay una búsqueda en curso. Espera a que termine y vuelve a mirar las propuestas.",
  revision_fallida: "No se pudo completar la búsqueda. Intenta de nuevo.",
};

export const textosDeRechazoDelChat: Readonly<Record<string, string>> = {
  sin_cliente: "El asistente no está conectado: falta la clave del servicio de IA en el servidor.",
  sin_modelo: "El asistente no está conectado: no hay un modelo de IA configurado para este comercio.",
  demasiadas_solicitudes: "Hiciste muchas consultas seguidas. Espera unos minutos e intenta de nuevo.",
  sin_precio: "El modelo configurado no tiene precio, así que no se usa.",
  fallo_del_modelo: "El servicio de IA no respondió. Puede ser que el modelo configurado ya no exista o que la clave no sirva. Avisa a quien administra la app.",
  fallo_del_presupuesto: "No se pudo comprobar el tope de gasto del chat. Intenta de nuevo en un momento.",
  fallo_de_herramienta: "No se pudieron leer los datos para responder. Intenta de nuevo.",
  sin_presupuesto: "Se alcanzó el tope de gasto del chat por hoy.",
  plazo_agotado: "La respuesta tardó demasiado. Intenta con una pregunta más corta.",
  tope_de_pasos: "La pregunta necesitó demasiados pasos. Intenta con una más concreta.",
  tope_de_herramientas: "La pregunta necesitó demasiadas consultas. Intenta con una más concreta.",
  respuesta_cortada: "La respuesta quedó incompleta. Intenta de nuevo.",
  respuesta_demasiado_larga: "La respuesta salió demasiado larga. Pide algo más concreto.",
  respuesta_vacia: "El agente no devolvió respuesta. Intenta de nuevo.",
  pregunta_invalida: "Escribe una pregunta de hasta 2000 caracteres.",
};
export const textoDeRechazoDelChatDesconocido = "No pudimos responder. Intenta de nuevo.";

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
