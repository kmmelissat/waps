import { textosDeRechazo } from "./rechazos";

export const textosDeRechazoDeExistencias: Readonly<Record<string, string>> = {
  ...textosDeRechazo,
  no_encontrado: "No encontramos ese producto",
  sin_stock: "No hay suficiente disponible: lo reservado no se puede mover ni descontar",
  motivo_requerido: "Escribe el motivo del ajuste",
  ya_aplicada: "La cantidad ya es esa; no hay nada que ajustar",
  linea_invalida: "La cantidad debe ser un número entero de 0 en adelante",
  rastreo_incorrecto: "Este producto se maneja por equipo con IMEI y no se ajusta por cantidad",
};

export const textosDeMoverExistencias = {
  abrir: "Ajustar o trasladar",
  ajustar: "Ajustar",
  trasladar: "Trasladar",
  producto: "Producto",
  sucursal: "Sucursal",
  origen: "Sale de",
  destino: "Llega a",
  cantidadNueva: "Cantidad contada",
  cantidad: "Cantidad a trasladar",
  motivo: "Motivo",
  ayudaDelMotivo: "Queda registrado en el movimiento",
  volver: "Volver",
  guardando: "Guardando…",
  ajustado: "Ajuste guardado",
  trasladado: "Traslado guardado",
} as const;
