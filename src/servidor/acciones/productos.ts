"use server";
import { z } from "zod";
import {
  agregarFotoDeProducto,
  bytesMaximosDeUnaFoto,
  cambiarColorDeFoto,
  camposDeCategoria,
  crearProductoNuevo,
  datosParaFormularioDeProducto,
  editarProductoExistente,
  fichaDeProducto,
  hacerFotoPrincipal,
  leerProductoParaEditar,
  listarProductosParaAdministrar,
  quitarFotoDeProducto,
} from "@/datos/inventario/productos";
import { maximoDeColores, maximoDeEspecificaciones } from "@/dominio/ficha-de-producto";
import { atributosDeFormulario, centavosDeTexto, textoDeCentavos, tipoDeImagen } from "@/dominio/producto";
import { definirAccion } from "../definir-accion";
import { fotoPrincipalPorSku } from "../foto-principal-de-producto";

const proveedorOpcional = z
  .string()
  .nullish()
  .transform((valor) => (valor === undefined || valor === null || valor === "" ? null : valor))
  .pipe(z.uuid().nullable());

const montoValido = (valor: string) => centavosDeTexto(valor) !== null;

const camposDelFormulario = {
  sku: z
    .string()
    .trim()
    .min(1, "Falta el SKU")
    .max(60)
    .transform((valor) => valor.toUpperCase()),
  nombre: z.string().trim().min(1, "Falta el nombre").max(200),
  proveedorId: proveedorOpcional,
  precio: z.string().refine(montoValido, "El precio debe ser un monto en dólares, como 1299.50"),
  costo: z
    .string()
    .nullish()
    .transform((valor) => (valor === undefined || valor === null ? "" : valor.trim()))
    .refine((valor) => valor === "" || montoValido(valor), "El costo debe ser un monto en dólares, como 850.00"),
  descripcion: z
    .string()
    .nullish()
    .transform((valor) => (valor === undefined || valor === null || valor.trim() === "" ? null : valor.trim()))
    .pipe(z.string().max(4000, "La descripción es demasiado larga").nullable()),
  activo: z.union([z.boolean(), z.enum(["true", "false"]).transform((valor) => valor === "true")]).default(true),
  atributos: z.record(z.string(), z.string()).default({}),
  colores: z
    .array(z.object({ nombre: z.string().trim().min(1, "Falta el nombre del color").max(40), hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "El color debe ser un hex como #3a7bd5") }))
    .max(maximoDeColores)
    .default([]),
  especificaciones: z
    .array(z.object({ etiqueta: z.string().trim().min(1, "Falta la etiqueta").max(40), valor: z.string().trim().min(1, "Falta el valor").max(80) }))
    .max(maximoDeEspecificaciones)
    .default([]),
};

const entradaDeCrear = z.object({ ...camposDelFormulario, categoriaId: z.uuid() });
const entradaDeEditar = z.object({ ...camposDelFormulario, id: z.uuid() });

function enCentavos(texto: string): number {
  const centavos = centavosDeTexto(texto);
  if (centavos === null) {
    throw new Error("El monto ya se validó");
  }
  return centavos;
}

function costoEnCentavos(costo: string): number | null {
  return costo === "" ? null : enCentavos(costo);
}

/** Productos · Listar todos los productos con foto, existencias y ventas de 30 días */
export const listarProductosDelCatalogo = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ db }) {
    const [productos, fotoDe] = await Promise.all([listarProductosParaAdministrar(db, new Date()), fotoPrincipalPorSku(db)]);
    return { ok: true, datos: productos.map((producto) => ({ ...producto, foto: fotoDe(producto.sku) })) };
  },
});

/** Productos · Ver las categorías con sus campos y los proveedores para armar el formulario */
export const datosDelFormularioDeProducto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({}),
  async ejecutar({ db }) {
    return { ok: true, datos: await datosParaFormularioDeProducto(db) };
  },
});

/** Productos · Leer un producto para editarlo, con precio y costo en texto */
export const productoParaEditar = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ id: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const encontrado = await leerProductoParaEditar(db, entrada.id);
    if (encontrado === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const { precioCentavos, costoCentavos, atributos, descripcion, ...resto } = encontrado;
    const textos = Object.fromEntries(Object.entries(atributos).map(([clave, valor]) => [clave, String(valor)]));
    return {
      ok: true,
      datos: { ...resto, descripcion: descripcion ?? "", precio: textoDeCentavos(precioCentavos), costo: costoCentavos === 0 ? "" : textoDeCentavos(costoCentavos), atributos: textos },
    };
  },
});

/** Productos · Ver fotos, existencias por sucursal, ventas y movimientos de un producto */
export const fichaDelProducto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ id: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const [ficha, producto, fotoDe] = await Promise.all([fichaDeProducto(db, entrada.id, new Date()), leerProductoParaEditar(db, entrada.id), fotoPrincipalPorSku(db)]);
    return { ok: true, datos: { ...ficha, fotoDeArchivo: producto === null || ficha.fotos.length > 0 ? null : fotoDe(producto.sku) } };
  },
});

/** Productos · Crear un producto nuevo (solo el dueño) */
export const crearProducto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: entradaDeCrear,
  async ejecutar({ entrada, db }) {
    const campos = await camposDeCategoria(db, entrada.categoriaId);
    const { precio, costo, atributos, ...resto } = entrada;
    const resultado = await crearProductoNuevo(db, { ...resto, precioCentavos: enCentavos(precio), costoCentavos: costoEnCentavos(costo), atributos: atributosDeFormulario(campos, atributos) });
    return resultado.ok ? { ok: true, datos: { id: resultado.id } } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Productos · Editar un producto existente (solo el dueño) */
export const editarProducto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: entradaDeEditar,
  async ejecutar({ entrada, db }) {
    const { id, precio, costo, atributos, ...resto } = entrada;
    const actual = await leerProductoParaEditar(db, id);
    if (actual === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const campos = await camposDeCategoria(db, actual.categoriaId);
    const resultado = await editarProductoExistente(db, id, { ...resto, precioCentavos: enCentavos(precio), costoCentavos: costoEnCentavos(costo), atributos: atributosDeFormulario(campos, atributos) });
    return resultado.ok ? { ok: true, datos: { id: resultado.id } } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Productos · Subir una foto de un producto desde la app (JPEG, PNG o WebP) */
export const subirFotoDeProducto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ productoId: z.uuid(), archivo: z.instanceof(File, { error: "Elige una imagen" }), color: z.string().trim().max(40).optional() }),
  async ejecutar({ entrada, db }) {
    if (entrada.archivo.size === 0 || entrada.archivo.size > bytesMaximosDeUnaFoto) {
      return { ok: false, error: "entrada_invalida", detalle: "La foto debe pesar menos de 4 MB" };
    }
    const contenido = Buffer.from(await entrada.archivo.arrayBuffer());
    const tipo = tipoDeImagen(contenido);
    if (tipo === null) {
      return { ok: false, error: "entrada_invalida", detalle: "La foto debe ser JPG, PNG o WebP" };
    }
    const resultado = await agregarFotoDeProducto(db, entrada.productoId, { tipo, contenido, color: entrada.color ?? null });
    return resultado.ok ? { ok: true, datos: { id: resultado.id } } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Productos · Quitar una foto de un producto */
export const quitarFoto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ productoId: z.uuid(), fotoId: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const resultado = await quitarFotoDeProducto(db, entrada.productoId, entrada.fotoId);
    return resultado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Productos · Asignar una foto a un color del producto, o dejarla general */
export const asignarColorALaFoto = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ productoId: z.uuid(), fotoId: z.uuid(), color: z.string().trim().max(40).nullable() }),
  async ejecutar({ entrada, db }) {
    const resultado = await cambiarColorDeFoto(db, entrada.productoId, entrada.fotoId, entrada.color);
    return resultado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});

/** Productos · Poner una foto como la principal */
export const ponerFotoPrincipal = definirAccion({
  roles: ["dueno"],
  sucursales: "no_aplica",
  entrada: z.object({ productoId: z.uuid(), fotoId: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const resultado = await hacerFotoPrincipal(db, entrada.productoId, entrada.fotoId);
    return resultado.ok ? { ok: true, datos: null } : { ok: false, error: "rechazado", detalle: resultado.motivo };
  },
});
