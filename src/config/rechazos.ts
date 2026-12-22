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
  ya_aplicada: "Esta carga ya se aplicó",
  la_revision_cambio: "El inventario cambió desde la revisión. Revisa la carga de nuevo antes de guardar",
  sku_repetido: "Ya existe un producto con ese SKU",
  demasiadas_fotos: "Ya tiene el máximo de fotos. Quita una para subir otra",
  color_invalido: "Ese color no está en la lista de colores del producto",
  atributos_invalidos: "Revisa los campos de la categoría: falta alguno obligatorio o tiene un valor inválido",
};

export const textosDeRechazoDeCarga: Readonly<Record<string, string>> = {
  no_es_xlsx: "El archivo no es un Excel (.xlsx). Guárdalo como «Libro de Excel» y vuelve a subirlo",
  ilegible: "No pudimos leer este archivo. Revisa que sea un Excel (.xlsx) y que no tenga contraseña",
  demasiado_grande: "El archivo pesa más de lo permitido. Divídelo en partes",
  demasiadas_filas: "El archivo trae más filas de las permitidas por carga. Divídelo en partes",
  sin_filas: "No encontramos filas con datos",
  hoja_sin_categoria: "Elige la categoría de cada hoja que vas a cargar",
  faltan_columnas: "Faltan columnas obligatorias. Empareja todas las columnas que faltan",
  ya_cargado: "Este archivo ya se cargó",
  ...textosDeRechazo,
};

export const textoDeRechazoDesconocido = "No se pudo completar la acción";
