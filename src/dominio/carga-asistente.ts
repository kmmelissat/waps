export type PasoDelAsistente = "archivo" | "columnas" | "revision" | "resultado";

export type EstadoDeHojaLeida = "lista" | "sin_categoria" | "sin_encabezados" | "faltan_columnas" | "sin_filas";

export interface HojaDelArchivo {
  readonly nombre: string;
  readonly estado: EstadoDeHojaLeida;
  readonly categoria: string | null;
  readonly omitida: boolean;
}

export interface LecturaDelArchivo {
  readonly nombreArchivo: string;
  readonly yaCargado: { readonly nombreArchivo: string; readonly aplicadoEn: string | null } | null;
  readonly hojas: readonly HojaDelArchivo[];
}

export interface RevisionDeLaCarga {
  readonly cargaId: string;
  readonly entran: number;
  readonly porConfirmar: number;
}

export interface EstadoDelAsistente {
  readonly paso: PasoDelAsistente;
  readonly lectura: LecturaDelArchivo | null;
  readonly revision: RevisionDeLaCarga | null;
  readonly confirmando: boolean;
}

export type EventoDelAsistente =
  | { readonly tipo: "archivo_leido"; readonly lectura: LecturaDelArchivo }
  | { readonly tipo: "revision_lista"; readonly revision: RevisionDeLaCarga }
  | { readonly tipo: "continuar" }
  | { readonly tipo: "volver" }
  | { readonly tipo: "confirmar" }
  | { readonly tipo: "confirmacion_fallida" }
  | { readonly tipo: "confirmada" }
  | { readonly tipo: "reiniciar" };

export type BloqueoDeAvance =
  | "sin_lectura"
  | "ya_cargado"
  | "hoja_sin_categoria"
  | "hoja_sin_columnas"
  | "sin_hojas_listas"
  | "sin_revision"
  | "sin_filas_que_entren"
  | "confirmando"
  | "terminado";

export const estadoInicialDelAsistente: EstadoDelAsistente = { paso: "archivo", lectura: null, revision: null, confirmando: false };

function bloqueoDeColumnas(lectura: LecturaDelArchivo): BloqueoDeAvance | null {
  const usadas = lectura.hojas.filter((hoja) => !hoja.omitida);
  if (usadas.some((hoja) => hoja.categoria === null)) {
    return "hoja_sin_categoria";
  }
  if (usadas.some((hoja) => hoja.estado === "sin_encabezados" || hoja.estado === "faltan_columnas")) {
    return "hoja_sin_columnas";
  }
  return usadas.some((hoja) => hoja.estado === "lista") ? null : "sin_hojas_listas";
}

/** Carga · Decir por qué el asistente no puede avanzar desde su paso actual, o nada si puede */
export function bloqueoDeAvance(estado: EstadoDelAsistente): BloqueoDeAvance | null {
  if (estado.paso === "resultado") {
    return "terminado";
  }
  if (estado.confirmando) {
    return "confirmando";
  }
  if (estado.lectura === null) {
    return "sin_lectura";
  }
  if (estado.lectura.yaCargado !== null) {
    return "ya_cargado";
  }
  if (estado.paso === "archivo") {
    return null;
  }
  if (estado.paso === "columnas") {
    return bloqueoDeColumnas(estado.lectura);
  }
  if (estado.revision === null) {
    return "sin_revision";
  }
  return estado.revision.entran > 0 ? null : "sin_filas_que_entren";
}

function alLeerElArchivo(estado: EstadoDelAsistente, lectura: LecturaDelArchivo): EstadoDelAsistente {
  if (estado.paso !== "archivo" && estado.paso !== "columnas") {
    return estado;
  }
  return { ...estadoInicialDelAsistente, paso: lectura.yaCargado === null ? "columnas" : "archivo", lectura };
}

function alVolver(estado: EstadoDelAsistente): EstadoDelAsistente {
  if (estado.confirmando) {
    return estado;
  }
  if (estado.paso === "columnas") {
    return estadoInicialDelAsistente;
  }
  return estado.paso === "revision" ? { ...estado, paso: "columnas", revision: null } : estado;
}

/** Carga · Pasar el asistente de la carga desde Excel al estado siguiente según lo que ocurrió, sin tocar nada fuera de él */
export function reducirAsistente(estado: EstadoDelAsistente, evento: EventoDelAsistente): EstadoDelAsistente {
  switch (evento.tipo) {
    case "archivo_leido":
      return alLeerElArchivo(estado, evento.lectura);
    case "revision_lista":
      return estado.paso === "revision" && !estado.confirmando ? { ...estado, revision: evento.revision } : estado;
    case "continuar":
      return bloqueoDeAvance(estado) === null && (estado.paso === "columnas" || estado.paso === "archivo") ? { ...estado, paso: estado.paso === "archivo" ? "columnas" : "revision" } : estado;
    case "volver":
      return alVolver(estado);
    case "confirmar":
      return estado.paso === "revision" && bloqueoDeAvance(estado) === null ? { ...estado, confirmando: true } : estado;
    case "confirmacion_fallida":
      return estado.confirmando ? { ...estado, confirmando: false } : estado;
    case "confirmada":
      return estado.confirmando ? { ...estado, paso: "resultado", confirmando: false } : estado;
    case "reiniciar":
      return estadoInicialDelAsistente;
  }
}
