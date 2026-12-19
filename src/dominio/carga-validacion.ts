import { buscarSucursal, type SucursalConocida } from "./carga-sucursales";
import { claveDeComparacion, leerCantidad, leerMontoEnCentavos, limpiarTexto, type MotivoDeMontoInvalido } from "./carga-texto";
import { esImeiValido } from "./imei";

export type NivelDeProblema = "error" | "aviso" | "info";
export type EstadoDeFila = "lista" | "aviso" | "error" | "por_confirmar" | "ignorada";

export interface Problema {
  readonly codigo: string;
  readonly nivel: NivelDeProblema;
  readonly mensaje: string;
}

export interface CampoDeCarga {
  readonly clave: string;
  readonly etiqueta: string;
  readonly obligatorio: boolean;
  readonly opciones: readonly string[] | null;
}

export interface ReglasDeCarga {
  readonly rastreo: "por_unidad" | "por_cantidad";
  readonly validacionDeIdentificador: string | null;
  readonly campos: readonly CampoDeCarga[];
  readonly grados: readonly string[];
  readonly condiciones: Readonly<Record<string, { readonly condicion: "nuevo" | "usado"; readonly grado: string | null }>>;
  readonly umbralDeCantidadAlta: number;
}

export interface ContextoDeCarga {
  readonly reglas: ReglasDeCarga;
  readonly sucursales: readonly SucursalConocida[];
  readonly identificadoresExistentes: ReadonlySet<string>;
  readonly productosExistentes: ReadonlyMap<string, { readonly nombre: string; readonly precioCentavos: number | null }>;
  readonly existencias: ReadonlyMap<string, number>;
  readonly sucursalesAceptadas: ReadonlyMap<string, string>;
}

export interface FilaLeida {
  readonly hoja: string;
  readonly numero: number;
  readonly valores: Readonly<Record<string, string>>;
}

export interface DatosDeFila {
  readonly sku: string;
  readonly skuPropuesto: boolean;
  readonly nombre: string;
  readonly campos: Readonly<Record<string, string>>;
  readonly identificador: string | null;
  readonly condicion: "nuevo" | "usado" | null;
  readonly grado: string | null;
  readonly sucursal: string;
  readonly cantidad: number;
  readonly costoCentavos: number;
  readonly precioCentavos: number | null;
  readonly productoNuevo: boolean;
}

export interface FilaValidada {
  readonly hoja: string;
  readonly numero: number;
  readonly estado: EstadoDeFila;
  readonly problemas: readonly Problema[];
  readonly datos: DatosDeFila | null;
}

export interface ResumenDeCarga {
  readonly leidas: number;
  readonly listas: number;
  readonly conAviso: number;
  readonly conError: number;
  readonly porConfirmar: number;
  readonly ignoradas: number;
  readonly entran: number;
  readonly noEntran: number;
  readonly productosNuevos: number;
}

interface Borrador {
  readonly fila: FilaLeida;
  readonly problemas: Problema[];
  datos: DatosDeFila | null;
  ignorada: boolean;
  porConfirmar: boolean;
}

const mensajesDeMonto: Readonly<Record<MotivoDeMontoInvalido, (texto: string) => string>> = {
  vacio: () => "Falta el monto",
  negativo: () => "El monto no puede ser negativo",
  formato: (texto) => `«${texto}» no es un monto`,
  ambiguo: (texto) => `No entiendo si «${texto}» es un monto con decimales o con miles. Escríbelo con dos decimales`,
  decimales: (texto) => `«${texto}» tiene demasiados decimales. Usa dos como máximo`,
};

const largoMaximoDeUnaCelda = 200;
const veces = 10;

/** Carga · Dejar un SKU escrito en una celda en su forma de guardar, sin espacios de más y en mayúsculas */
export function normalizarSku(texto: string): string {
  return limpiarTexto(texto).toUpperCase();
}

function sinEspacios(texto: string): string {
  return claveDeComparacion(texto).replace(/ /g, "");
}

/** Carga · Proponer un SKU a partir del nombre cuando la fila no trae uno */
export function skuPropuestoDe(nombre: string): string {
  return claveDeComparacion(nombre).toUpperCase().replace(/ /g, "-");
}

/** Carga · Dejar un identificador escrito en una celda en la forma en que se compara con el inventario */
export function identificadorDeCelda(texto: string, validacion: string | null): string {
  const limpio = limpiarTexto(texto);
  return validacion === "imei" ? limpio.replace(/[\s-]/g, "") : limpio;
}

function problema(codigo: string, nivel: NivelDeProblema, mensaje: string): Problema {
  return { codigo, nivel, mensaje };
}

function esSospechosa(celda: string): boolean {
  return /^[=+\-@][^\d.,\s]/.test(celda) || celda.length > largoMaximoDeUnaCelda;
}

function validarIdentificador(texto: string, reglas: ReglasDeCarga, existentes: ReadonlySet<string>, problemas: Problema[]): string | null {
  const crudo = limpiarTexto(texto);
  if (crudo === "") {
    problemas.push(problema("imei_vacio", "error", "Falta el identificador. Cada equipo necesita el suyo"));
    return null;
  }
  const variosGrupos = (crudo.match(/\d{15}/g) ?? []).length > 1;
  if (/[/;,]/.test(crudo) || variosGrupos) {
    problemas.push(problema("imei_multiple", "error", "Hay más de un identificador en una celda. Sepáralos en filas"));
    return null;
  }
  if (reglas.validacionDeIdentificador !== "imei") {
    if (existentes.has(crudo)) {
      problemas.push(problema("imei_ya_existe", "error", `«${crudo}» ya está registrado en el inventario`));
    }
    return crudo;
  }
  const limpio = crudo.replace(/[\s-]/g, "");
  if (!/^\d{15}$/.test(limpio)) {
    const mensaje = /^\d+$/.test(limpio)
      ? `«${limpio}» tiene ${String(limpio.length)} dígitos; debe tener 15`
      : `«${crudo}» no es un IMEI: tiene letras o símbolos (¿Excel lo convirtió en número?)`;
    problemas.push(problema("imei_formato", "error", mensaje));
    return null;
  }
  if (!esImeiValido(limpio)) {
    problemas.push(problema("imei_digito_control", "error", `«${limpio}» no es un IMEI válido (probable error de tecleo)`));
    return limpio;
  }
  if (existentes.has(limpio)) {
    problemas.push(problema("imei_ya_existe", "error", `«${limpio}» ya está registrado en el inventario`));
  }
  return limpio;
}

function validarCondicion(
  valores: Readonly<Record<string, string>>,
  reglas: ReglasDeCarga,
  problemas: Problema[],
): { readonly condicion: "nuevo" | "usado" | null; readonly grado: string | null } {
  const texto = limpiarTexto(valores.condicion ?? "");
  if (texto === "") {
    problemas.push(problema("condicion_vacia", "error", "Falta la condición: escribe nuevo o usado"));
    return { condicion: null, grado: null };
  }
  const lectura = reglas.condiciones[claveDeComparacion(texto)];
  if (lectura === undefined) {
    problemas.push(problema("condicion_desconocida", "error", `No reconozco la condición «${texto}». Usa nuevo o usado`));
    return { condicion: null, grado: null };
  }
  const gradoEscrito = limpiarTexto(valores.grado ?? "");
  if (lectura.condicion === "nuevo") {
    if (gradoEscrito !== "") {
      problemas.push(problema("grado_en_nuevo", "aviso", "Un equipo nuevo no lleva grado: se ignora"));
    }
    return { condicion: "nuevo", grado: null };
  }
  if (lectura.grado !== null) {
    problemas.push(problema("condicion_como_grado", "info", `Se leyó como usado, grado ${lectura.grado}`));
    return { condicion: "usado", grado: lectura.grado };
  }
  if (gradoEscrito === "") {
    problemas.push(problema("grado_faltante", "error", "Un equipo usado necesita su grado"));
    return { condicion: "usado", grado: null };
  }
  const delaLista = reglas.grados.find((grado) => claveDeComparacion(grado) === claveDeComparacion(gradoEscrito));
  if (delaLista === undefined) {
    problemas.push(problema("grado_invalido", "error", `El grado «${gradoEscrito}» no está en la lista: ${reglas.grados.join(", ")}`));
    return { condicion: "usado", grado: null };
  }
  return { condicion: "usado", grado: delaLista };
}

function validarCampos(valores: Readonly<Record<string, string>>, reglas: ReglasDeCarga, problemas: Problema[]): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const campo of reglas.campos) {
    const valor = limpiarTexto(valores[campo.clave] ?? "");
    if (valor === "") {
      if (campo.obligatorio) {
        problemas.push(problema("campo_obligatorio", "error", `Falta ${campo.etiqueta}`));
      }
      continue;
    }
    if (campo.opciones === null) {
      campos[campo.clave] = valor;
      continue;
    }
    const exacta = campo.opciones.find((opcion) => claveDeComparacion(opcion) === claveDeComparacion(valor));
    if (exacta !== undefined) {
      campos[campo.clave] = exacta;
      continue;
    }
    const deForma = campo.opciones.find((opcion) => sinEspacios(opcion) === sinEspacios(valor));
    const ayuda = deForma === undefined ? `Opciones: ${campo.opciones.join(", ")}` : `Escríbelo como «${deForma}»`;
    problemas.push(problema("campo_opcion_invalida", "error", `${campo.etiqueta}: «${valor}» no está en la lista. ${ayuda}`));
  }
  return campos;
}

function validarSucursal(texto: string, contexto: ContextoDeCarga, problemas: Problema[], borrador: Borrador): string | null {
  const lectura = buscarSucursal(texto, contexto.sucursales);
  const nombreDe = (codigo: string): string => contexto.sucursales.find((sucursal) => sucursal.codigo === codigo)?.nombre ?? codigo;
  switch (lectura.tipo) {
    case "vacia":
      problemas.push(problema("sucursal_vacia", "error", "Falta la sucursal"));
      return null;
    case "desconocida":
      problemas.push(problema("sucursal_desconocida", "error", `No reconozco la sucursal «${limpiarTexto(texto)}»`));
      return null;
    case "ambigua":
      problemas.push(problema("sucursal_ambigua", "error", `Escribe cuál: ${lectura.candidatas.map(nombreDe).join(" o ")}`));
      return null;
    case "exacta":
      return lectura.codigo;
    case "variante":
      problemas.push(problema("sucursal_variante", "info", `«${limpiarTexto(texto)}» se leyó como ${nombreDe(lectura.codigo)}`));
      return lectura.codigo;
    case "sugerida": {
      const aceptada = contexto.sucursalesAceptadas.get(claveDeComparacion(texto));
      if (aceptada === undefined) {
        problemas.push(problema("sucursal_sugerida", "aviso", `«${limpiarTexto(texto)}» podría ser ${nombreDe(lectura.codigo)}. Confírmalo para que entre`));
        borrador.porConfirmar = true;
        return null;
      }
      problemas.push(problema("sucursal_confirmada", "info", `«${limpiarTexto(texto)}» se confirmó como ${nombreDe(aceptada)}`));
      return aceptada;
    }
  }
}

function validarCantidad(
  valores: Readonly<Record<string, string>>,
  contexto: ContextoDeCarga,
  sku: string,
  sucursal: string | null,
  problemas: Problema[],
): number {
  const texto = limpiarTexto(valores.cantidad ?? "");
  if (contexto.reglas.rastreo === "por_unidad") {
    const lectura = texto === "" ? null : leerCantidad(texto);
    if (lectura !== null && !(lectura.ok && lectura.valor === 1)) {
      problemas.push(problema("imei_con_cantidad", "error", "Un equipo con identificador es una sola unidad"));
    }
    return 1;
  }
  const lectura = leerCantidad(texto);
  if (!lectura.ok) {
    const mensaje = lectura.motivo === "vacia" ? "Falta la cantidad" : `«${texto}» no es una cantidad entera`;
    problemas.push(problema("cantidad_invalida", "error", mensaje));
    return 0;
  }
  if (lectura.valor <= 0) {
    problemas.push(problema("cantidad_no_positiva", "error", "La cantidad debe ser mayor que cero: una carga inicial no resta"));
    return lectura.valor;
  }
  if (lectura.valor > contexto.reglas.umbralDeCantidadAlta) {
    problemas.push(problema("cantidad_alta", "aviso", `${String(lectura.valor)} es una cantidad muy alta: revisa que no sea un error de tecleo`));
  }
  const yaHay = sucursal === null ? 0 : (contexto.existencias.get(`${sku}|${sucursal}`) ?? 0);
  if (yaHay > 0) {
    problemas.push(problema("ya_hay_existencias", "error", `Ya hay ${String(yaHay)} en esa sucursal. La carga inicial no suma; registra una entrada normal`));
  }
  return lectura.valor;
}

function leerMonto(texto: string, etiqueta: string, codigo: string, problemas: Problema[]): number | null {
  const lectura = leerMontoEnCentavos(texto);
  if (lectura.ok) {
    return lectura.centavos;
  }
  problemas.push(problema(codigo, "error", `${etiqueta}: ${mensajesDeMonto[lectura.motivo](limpiarTexto(texto))}`));
  return null;
}

function evaluarFila(fila: FilaLeida, contexto: ContextoDeCarga): Borrador {
  const borrador: Borrador = { fila, problemas: [], datos: null, ignorada: false, porConfirmar: false };
  const problemas = borrador.problemas;
  const valores = fila.valores;
  const celdas = Object.values(valores).map(limpiarTexto);
  const primera = celdas.find((celda) => celda !== "");
  if (primera === undefined) {
    problemas.push(problema("fila_en_blanco", "info", "Fila en blanco"));
    borrador.ignorada = true;
    return borrador;
  }
  if (/^(?:sub)?total(?:es)?(?: |$)/.test(claveDeComparacion(primera)) && limpiarTexto(valores.imei ?? "") === "") {
    problemas.push(problema("fila_de_total", "info", "Fila de total ignorada"));
    borrador.ignorada = true;
    return borrador;
  }
  const textoSku = limpiarTexto(valores.sku ?? "");
  const nombre = limpiarTexto(valores.producto ?? "");
  if (textoSku === "" && nombre === "" && limpiarTexto(valores.imei ?? "") === "") {
    problemas.push(problema("fila_vacia_parcial", "info", "Fila sin SKU, producto ni identificador: se ignora"));
    borrador.ignorada = true;
    return borrador;
  }
  if (celdas.some(esSospechosa)) {
    problemas.push(problema("contenido_sospechoso", "aviso", "Una celda parece una fórmula pegada o es demasiado larga: revísala"));
  }

  let sku = normalizarSku(textoSku);
  let skuPropuesto = false;
  if (sku === "" && nombre === "") {
    problemas.push(problema("producto_vacio", "error", "Escribe el SKU o el nombre del producto"));
  } else if (sku === "") {
    sku = skuPropuestoDe(nombre);
    skuPropuesto = true;
    problemas.push(problema("producto_sin_sku", "aviso", `Sin SKU: se propone ${sku}`));
  }

  const campos = validarCampos(valores, contexto.reglas, problemas);
  const porUnidad = contexto.reglas.rastreo === "por_unidad";
  const identificador = porUnidad ? validarIdentificador(valores.imei ?? "", contexto.reglas, contexto.identificadoresExistentes, problemas) : null;
  const { condicion, grado } = porUnidad ? validarCondicion(valores, contexto.reglas, problemas) : { condicion: null, grado: null };
  const sucursal = validarSucursal(valores.sucursal ?? "", contexto, problemas, borrador);
  const cantidad = validarCantidad(valores, contexto, sku, sucursal, problemas);

  const costo = leerMonto(valores.costo ?? "", "Costo", "costo_invalido", problemas);
  if (costo === 0) {
    problemas.push(problema("costo_cero", "aviso", "El costo es cero: deforma el costo promedio y el margen"));
  }
  const textoPrecio = limpiarTexto(valores.precio ?? "");
  const precio = textoPrecio === "" ? null : leerMonto(textoPrecio, "Precio", "precio_invalido", problemas);
  const existente = contexto.productosExistentes.get(sku);
  if (existente === undefined) {
    problemas.push(problema("producto_nuevo", "info", `El SKU ${sku} no existe: la carga lo crea`));
    if (textoPrecio === "") {
      problemas.push(problema("producto_nuevo_sin_precio", "error", "El producto es nuevo y necesita precio"));
    }
  } else if (precio !== null && existente.precioCentavos !== null && precio !== existente.precioCentavos) {
    problemas.push(problema("producto_precio_distinto", "aviso", "El SKU existe con otro precio: se mantiene el del catálogo"));
  }
  if (costo !== null && precio !== null && costo > precio) {
    problemas.push(problema("costo_mayor_que_precio", "aviso", "El costo es mayor que el precio: el margen sería negativo"));
  }

  if (!problemas.some((p) => p.nivel === "error") && !borrador.porConfirmar && sucursal !== null && costo !== null) {
    borrador.datos = {
      sku,
      skuPropuesto,
      nombre: nombre === "" ? sku : nombre,
      campos,
      identificador,
      condicion,
      grado,
      sucursal,
      cantidad,
      costoCentavos: costo,
      precioCentavos: existente === undefined ? precio : existente.precioCentavos,
      productoNuevo: existente === undefined,
    };
  }
  return borrador;
}

function agrupar<T>(elementos: readonly T[], clave: (elemento: T) => string | null): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  for (const elemento of elementos) {
    const llave = clave(elemento);
    if (llave !== null) {
      grupos.set(llave, [...(grupos.get(llave) ?? []), elemento]);
    }
  }
  return grupos;
}

function listaDeFilas(borradores: readonly Borrador[]): string {
  const numeros = borradores.map((borrador) => String(borrador.fila.numero));
  return numeros.length <= 1 ? (numeros[0] ?? "") : `${numeros.slice(0, -1).join(", ")} y ${numeros.at(-1) ?? ""}`;
}

function firmaDeProducto(borrador: Borrador, campos: readonly string[]): string {
  const valores = borrador.fila.valores;
  return [sinEspacios(valores.producto ?? ""), ...campos.map((clave) => claveDeComparacion(valores[clave] ?? ""))].join("|");
}

function revisarEntreFilas(borradores: readonly Borrador[], contexto: ContextoDeCarga): void {
  const vivos = borradores.filter((borrador) => !borrador.ignorada);
  const clavesDeCampos = contexto.reglas.campos.map((campo) => campo.clave);

  for (const grupo of agrupar(vivos, (b) => {
    const identificador = limpiarTexto(b.fila.valores.imei ?? "").replace(/[\s-]/g, "");
    return identificador === "" || /[/;,]/.test(identificador) ? null : identificador;
  }).values()) {
    if (grupo.length > 1) {
      for (const borrador of grupo) {
        const valor = limpiarTexto(borrador.fila.valores.imei ?? "");
        borrador.problemas.push(problema("imei_repetido_archivo", "error", `«${valor}» está en las filas ${listaDeFilas(grupo)}. Déjalo una vez`));
      }
    }
  }

  const porSku = agrupar(vivos, (b) => {
    const sku = normalizarSku(b.fila.valores.sku ?? "");
    return sku === "" ? null : sku;
  });
  for (const [sku, grupo] of porSku) {
    const distintos = new Set(grupo.map((borrador) => firmaDeProducto(borrador, clavesDeCampos)));
    if (distintos.size > 1) {
      for (const borrador of grupo) {
        borrador.problemas.push(problema("producto_duplicado_sku", "error", `El SKU ${sku} aparece con productos distintos en las filas ${listaDeFilas(grupo)}`));
      }
    }
    if (contexto.reglas.rastreo === "por_unidad") {
      const costos = new Set(grupo.flatMap((borrador) => (borrador.datos === null ? [] : [borrador.datos.costoCentavos])));
      if (costos.size > 1) {
        for (const borrador of grupo) {
          borrador.problemas.push(problema("costo_mixto_por_unidad", "info", "Equipos del mismo SKU con costos distintos: cada unidad guarda el suyo"));
        }
      }
    }
    const costos = grupo.flatMap((borrador) => (borrador.datos === null || borrador.datos.costoCentavos <= 0 ? [] : [borrador.datos.costoCentavos])).sort((a, b) => a - b);
    const mitad = Math.floor(costos.length / 2);
    const mediana = costos.length % 2 === 1 ? (costos[mitad] ?? 0) : ((costos[mitad - 1] ?? 0) + (costos[mitad] ?? 0)) / 2;
    if (costos.length >= 3 && mediana > 0) {
      for (const borrador of grupo) {
        if (borrador.datos !== null && borrador.datos.costoCentavos >= mediana * veces) {
          borrador.problemas.push(problema("costo_atipico", "aviso", "El costo está muy lejos de los otros del mismo producto: revisa que no sea un error de tecleo"));
        }
      }
    }
  }

  const porFirma = agrupar(vivos, (b) => (limpiarTexto(b.fila.valores.producto ?? "") === "" ? null : firmaDeProducto(b, clavesDeCampos)));
  for (const grupo of porFirma.values()) {
    const skus = new Set(grupo.map((borrador) => normalizarSku(borrador.fila.valores.sku ?? "")));
    if (skus.size > 1) {
      for (const borrador of grupo) {
        borrador.problemas.push(problema("producto_parecido", "aviso", `Hay SKU distintos con el mismo producto (${[...skus].join(", ")}): quizá conviene unirlos`));
      }
    }
  }
}

function cerrar(borrador: Borrador): FilaValidada {
  const { fila, problemas } = borrador;
  const conError = problemas.some((p) => p.nivel === "error");
  let estado: EstadoDeFila = "lista";
  if (borrador.ignorada) {
    estado = "ignorada";
  } else if (conError) {
    estado = "error";
  } else if (borrador.porConfirmar) {
    estado = "por_confirmar";
  } else if (problemas.some((p) => p.nivel === "aviso")) {
    estado = "aviso";
  }
  const entra = estado === "lista" || estado === "aviso";
  return { hoja: fila.hoja, numero: fila.numero, estado, problemas, datos: entra ? borrador.datos : null };
}

/** Carga · Revisar cada fila leída del archivo y decir si entra, si tiene un error o si falta confirmar algo */
export function validarFilas(filas: readonly FilaLeida[], contexto: ContextoDeCarga): readonly FilaValidada[] {
  const borradores = filas.map((fila) => evaluarFila(fila, contexto));
  revisarEntreFilas(borradores, contexto);
  return borradores.map(cerrar);
}

/** Carga · Contar las filas por resultado de modo que siempre sumen el total leído */
export function resumirCarga(filas: readonly FilaValidada[]): ResumenDeCarga {
  const cuenta = (estado: EstadoDeFila): number => filas.filter((fila) => fila.estado === estado).length;
  const listas = cuenta("lista");
  const conAviso = cuenta("aviso");
  const conError = cuenta("error");
  const porConfirmar = cuenta("por_confirmar");
  const nuevos = new Set(filas.flatMap((fila) => (fila.datos?.productoNuevo === true ? [fila.datos.sku] : [])));
  return {
    leidas: filas.length,
    listas,
    conAviso,
    conError,
    porConfirmar,
    ignoradas: cuenta("ignorada"),
    entran: listas + conAviso,
    noEntran: conError + porConfirmar,
    productosNuevos: nuevos.size,
  };
}

/** Carga · Armar el texto del contenido a cargar, igual aunque cambie el orden o las mayúsculas, para reconocer una carga repetida */
export function contenidoCanonico(datos: readonly DatosDeFila[]): string {
  return datos
    .map((fila) =>
      [
        fila.sku,
        sinEspacios(fila.nombre),
        Object.entries(fila.campos)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([clave, valor]) => `${clave}=${claveDeComparacion(valor)}`)
          .join(","),
        fila.identificador ?? "",
        fila.condicion ?? "",
        claveDeComparacion(fila.grado ?? ""),
        fila.sucursal,
        String(fila.cantidad),
        String(fila.costoCentavos),
        String(fila.precioCentavos ?? ""),
      ].join("|"),
    )
    .sort()
    .join("\n");
}
