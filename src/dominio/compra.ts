export type ModalidadDeCompra = "recoger" | "entrega";

export interface DatosDeCompraEscritos {
  readonly nombre: string;
  readonly telefono: string;
  readonly modalidad: ModalidadDeCompra;
  readonly direccion?: string | undefined;
  readonly referencia?: string | undefined;
}

export type CampoDeCompra = "nombre" | "telefono" | "direccion" | "referencia";
export type ErroresDeCompra = Partial<Record<CampoDeCompra, string>>;

export interface DatosDeCompraLimpios {
  readonly nombre: string;
  readonly telefono: string;
  readonly direccion: string | null;
  readonly referencia: string | null;
}

const largoMaximoDelNombre = 80;
const largoMinimoDelNombre = 2;
const largoMaximoDeTexto = 200;
const largoMinimoDeDireccion = 6;
const digitosDelTelefono = { minimo: 8, maximo: 15 };
const caracteresDelTelefono = /^\+?[0-9 ()-]+$/;

function limpiar(texto: string | undefined): string {
  return (texto ?? "").trim().replace(/\s+/g, " ");
}

function telefonoValido(texto: string): boolean {
  if (!caracteresDelTelefono.test(texto)) {
    return false;
  }
  const digitos = texto.replace(/\D/g, "").length;
  return digitos >= digitosDelTelefono.minimo && digitos <= digitosDelTelefono.maximo;
}

/** Compra · Revisar y limpiar los datos que escribe quien compra sin cuenta */
export function validarDatosDeCompra(
  entrada: DatosDeCompraEscritos,
): { readonly ok: true; readonly datos: DatosDeCompraLimpios } | { readonly ok: false; readonly errores: ErroresDeCompra } {
  const nombre = limpiar(entrada.nombre);
  const telefono = limpiar(entrada.telefono);
  const direccion = limpiar(entrada.direccion);
  const referencia = limpiar(entrada.referencia);
  const errores: { -readonly [campo in CampoDeCompra]?: string } = {};
  if (nombre.length < largoMinimoDelNombre || nombre.length > largoMaximoDelNombre) {
    errores.nombre = "Escribe tu nombre";
  }
  if (!telefonoValido(telefono)) {
    errores.telefono = "Revisa tu teléfono";
  }
  if (entrada.modalidad === "entrega") {
    if (direccion.length < largoMinimoDeDireccion || direccion.length > largoMaximoDeTexto) {
      errores.direccion = "Escribe tu dirección";
    }
    if (referencia.length > largoMaximoDeTexto) {
      errores.referencia = "La referencia es muy larga";
    }
  }
  if (Object.keys(errores).length > 0) {
    return { ok: false, errores };
  }
  const conEntrega = entrada.modalidad === "entrega";
  return {
    ok: true,
    datos: { nombre, telefono, direccion: conEntrega ? direccion : null, referencia: conEntrega && referencia !== "" ? referencia : null },
  };
}
