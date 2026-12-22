export type PromocionAjustada = { etiqueta?: string | undefined; titulo: string; texto: string; vigenciaHasta?: string | undefined };
export type SucursalAjustada = { codigo: string; nombre: string; direccion?: string | undefined; horario?: string | undefined };
export type ContactoAjustado = { etiqueta: string; telefono: string };
export type FormaDePagoAjustada = { titulo: string; texto: string };
export type GarantiaAjustada = { titulo: string; texto: string; puntos?: string[] | undefined };
export type PagosAjustados = { titulo: string; formas: FormaDePagoAjustada[]; nota?: string | undefined };

export type AjustesDelComercio = {
  whatsapp?: string | undefined;
  contactos?: ContactoAjustado[] | undefined;
  horasParaPagar?: number | undefined;
  sucursales?: SucursalAjustada[] | undefined;
  promociones?: PromocionAjustada[] | undefined;
  garantia?: GarantiaAjustada | undefined;
  pagos?: PagosAjustados | undefined;
};

export type ErrorDeAjuste = { ruta: string; mensaje: string };

export type ResultadoDeValidacion = { valido: boolean; errores: ErrorDeAjuste[]; ajustes: AjustesDelComercio };

export type ContextoDeValidacion = { hoy: string; codigosDeSucursal: readonly string[] };

export const maximoDePromociones = 10;
export const maximoDeHorasParaPagar = 720;
const maximoDeHorario = 200;

/** Ajustes · Dejar un teléfono solo con dígitos */
export function normalizarTelefono(texto: string): string {
  return texto.replace(/\D/g, "");
}

const telefonoValido = (digitos: string) => /^\d{8,15}$/.test(digitos);

function recortar(texto: string | undefined): string | undefined {
  const limpio = texto?.trim();
  return limpio === undefined || limpio === "" ? undefined : limpio;
}

function fechaExiste(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (partes === null) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

function validarWhatsapp(entrada: string | undefined, errores: ErrorDeAjuste[]): string | undefined {
  const digitos = normalizarTelefono(entrada ?? "");
  if (digitos === "" && recortar(entrada) === undefined) return undefined;
  if (!telefonoValido(digitos)) {
    errores.push({ ruta: "whatsapp", mensaje: "El WhatsApp debe tener entre 8 y 15 dígitos con el código de país" });
    return undefined;
  }
  return digitos;
}

function validarContactos(entrada: ContactoAjustado[], errores: ErrorDeAjuste[]): ContactoAjustado[] {
  const vistos = new Set<string>();
  const resultado: ContactoAjustado[] = [];
  entrada.forEach((contacto, indice) => {
    const etiqueta = recortar(contacto.etiqueta);
    const telefono = normalizarTelefono(contacto.telefono);
    if (etiqueta === undefined) errores.push({ ruta: `contactos.${indice}.etiqueta`, mensaje: "El contacto necesita una etiqueta" });
    if (!telefonoValido(telefono)) {
      errores.push({ ruta: `contactos.${indice}.telefono`, mensaje: "El teléfono debe tener entre 8 y 15 dígitos con el código de país" });
    } else if (vistos.has(telefono)) {
      errores.push({ ruta: `contactos.${indice}.telefono`, mensaje: "Este teléfono ya está en la lista" });
    }
    vistos.add(telefono);
    if (etiqueta !== undefined) resultado.push({ etiqueta, telefono });
  });
  return resultado;
}

function validarHoras(horas: number, errores: ErrorDeAjuste[]): number | undefined {
  if (!Number.isInteger(horas) || horas < 1 || horas > maximoDeHorasParaPagar) {
    errores.push({
      ruta: "horasParaPagar",
      mensaje: `El plazo de reserva debe ser un número entero de horas entre 1 y ${maximoDeHorasParaPagar}`,
    });
    return undefined;
  }
  return horas;
}

function validarSucursales(entrada: SucursalAjustada[], contexto: ContextoDeValidacion, errores: ErrorDeAjuste[]): SucursalAjustada[] {
  const vistos = new Set<string>();
  const resultado: SucursalAjustada[] = [];
  entrada.forEach((sucursal, indice) => {
    const ruta = `sucursales.${indice}`;
    if (!contexto.codigosDeSucursal.includes(sucursal.codigo)) {
      errores.push({ ruta: `${ruta}.codigo`, mensaje: `La sucursal «${sucursal.codigo}» no existe` });
    } else if (vistos.has(sucursal.codigo)) {
      errores.push({ ruta: `${ruta}.codigo`, mensaje: `La sucursal «${sucursal.codigo}» está repetida` });
    }
    vistos.add(sucursal.codigo);
    const nombre = recortar(sucursal.nombre);
    if (nombre === undefined) errores.push({ ruta: `${ruta}.nombre`, mensaje: "El nombre de la sucursal no puede estar vacío" });
    const horario = recortar(sucursal.horario);
    if (horario !== undefined && horario.length > maximoDeHorario) {
      errores.push({ ruta: `${ruta}.horario`, mensaje: `El horario no puede pasar de ${maximoDeHorario} caracteres` });
    }
    if (nombre === undefined) return;
    const direccion = recortar(sucursal.direccion);
    resultado.push({ codigo: sucursal.codigo, nombre, ...(direccion === undefined ? {} : { direccion }), ...(horario === undefined ? {} : { horario }) });
  });
  return resultado;
}

function validarPromociones(entrada: PromocionAjustada[], hoy: string, errores: ErrorDeAjuste[]): PromocionAjustada[] {
  if (entrada.length > maximoDePromociones) {
    errores.push({ ruta: "promociones", mensaje: `Pueden ser hasta ${maximoDePromociones} promociones` });
    return [];
  }
  const resultado: PromocionAjustada[] = [];
  entrada.forEach((promocion, indice) => {
    const ruta = `promociones.${indice}`;
    const titulo = recortar(promocion.titulo);
    const texto = recortar(promocion.texto);
    const etiqueta = recortar(promocion.etiqueta);
    const vigenciaHasta = recortar(promocion.vigenciaHasta);
    if (titulo === undefined) errores.push({ ruta: `${ruta}.titulo`, mensaje: "La promoción necesita un título" });
    if (texto === undefined) errores.push({ ruta: `${ruta}.texto`, mensaje: "La promoción necesita un texto" });
    if (vigenciaHasta !== undefined) {
      if (!fechaExiste(vigenciaHasta)) {
        errores.push({ ruta: `${ruta}.vigenciaHasta`, mensaje: "La fecha no existe; use el formato AAAA-MM-DD" });
      } else if (vigenciaHasta < hoy) {
        errores.push({ ruta: `${ruta}.vigenciaHasta`, mensaje: "La fecha de vigencia ya pasó" });
      }
    }
    if (titulo === undefined || texto === undefined) return;
    resultado.push({ titulo, texto, ...(etiqueta === undefined ? {} : { etiqueta }), ...(vigenciaHasta === undefined ? {} : { vigenciaHasta }) });
  });
  return resultado;
}

function validarGarantia(entrada: GarantiaAjustada, errores: ErrorDeAjuste[]): GarantiaAjustada | undefined {
  const titulo = recortar(entrada.titulo);
  const texto = recortar(entrada.texto);
  if (titulo === undefined) errores.push({ ruta: "garantia.titulo", mensaje: "La garantía necesita un título" });
  if (texto === undefined) errores.push({ ruta: "garantia.texto", mensaje: "La garantía necesita un texto" });
  const puntos: string[] = [];
  (entrada.puntos ?? []).forEach((punto, indice) => {
    const limpio = recortar(punto);
    if (limpio === undefined) errores.push({ ruta: `garantia.puntos.${indice}`, mensaje: "Un punto de la garantía no puede estar vacío" });
    else puntos.push(limpio);
  });
  if (titulo === undefined || texto === undefined) return undefined;
  return { titulo, texto, puntos };
}

function validarPagos(entrada: PagosAjustados, errores: ErrorDeAjuste[]): PagosAjustados | undefined {
  const titulo = recortar(entrada.titulo);
  if (titulo === undefined) errores.push({ ruta: "pagos.titulo", mensaje: "Las formas de pago necesitan un título" });
  if (entrada.formas.length === 0) errores.push({ ruta: "pagos.formas", mensaje: "Agregue al menos una forma de pago" });
  const formas: FormaDePagoAjustada[] = [];
  entrada.formas.forEach((forma, indice) => {
    const tituloDeForma = recortar(forma.titulo);
    const texto = recortar(forma.texto);
    if (tituloDeForma === undefined) errores.push({ ruta: `pagos.formas.${indice}.titulo`, mensaje: "La forma de pago necesita un título" });
    if (texto === undefined) errores.push({ ruta: `pagos.formas.${indice}.texto`, mensaje: "La forma de pago necesita un texto" });
    if (tituloDeForma !== undefined && texto !== undefined) formas.push({ titulo: tituloDeForma, texto });
  });
  const nota = recortar(entrada.nota);
  if (titulo === undefined) return undefined;
  return { titulo, formas, ...(nota === undefined ? {} : { nota }) };
}

/** Ajustes · Validar y limpiar lo que el dueño escribió */
export function validarAjustes(entrada: AjustesDelComercio, contexto: ContextoDeValidacion): ResultadoDeValidacion {
  const errores: ErrorDeAjuste[] = [];
  const ajustes: AjustesDelComercio = {};
  if (entrada.whatsapp !== undefined) {
    const whatsapp = validarWhatsapp(entrada.whatsapp, errores);
    if (whatsapp !== undefined) ajustes.whatsapp = whatsapp;
  }
  if (entrada.contactos !== undefined) ajustes.contactos = validarContactos(entrada.contactos, errores);
  if (entrada.horasParaPagar !== undefined) {
    const horas = validarHoras(entrada.horasParaPagar, errores);
    if (horas !== undefined) ajustes.horasParaPagar = horas;
  }
  if (entrada.sucursales !== undefined) ajustes.sucursales = validarSucursales(entrada.sucursales, contexto, errores);
  if (entrada.promociones !== undefined) ajustes.promociones = validarPromociones(entrada.promociones, contexto.hoy, errores);
  if (entrada.garantia !== undefined) {
    const garantia = validarGarantia(entrada.garantia, errores);
    if (garantia !== undefined) ajustes.garantia = garantia;
  }
  if (entrada.pagos !== undefined) {
    const pagos = validarPagos(entrada.pagos, errores);
    if (pagos !== undefined) ajustes.pagos = pagos;
  }
  return { valido: errores.length === 0, errores, ajustes };
}
