"use server";
import { z } from "zod";
import {
  agregarFotoDeProducto,
  bytesMaximosDeUnaFoto,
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
import { atributosDeFormulario, centavosDeTexto, textoDeCentavos, tipoDeImagen } from "@/dominio/producto";
import { definirAccion } from "../definir-accion";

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
    return { ok: true, datos: await listarProductosParaAdministrar(db, new Date()) };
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
    return { ok: true, datos: await fichaDeProducto(db, entrada.id, new Date()) };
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
  entrada: z.object({ productoId: z.uuid(), archivo: z.instanceof(File, { error: "Elige una imagen" }) }),
  async ejecutar({ entrada, db }) {
    if (entrada.archivo.size === 0 || entrada.archivo.size > bytesMaximosDeUnaFoto) {
      return { ok: false, error: "entrada_invalida", detalle: "La foto debe pesar menos de 4 MB" };
    }
    const contenido = Buffer.from(await entrada.archivo.arrayBuffer());
    const tipo = tipoDeImagen(contenido);
    if (tipo === null) {
      return { ok: false, error: "entrada_invalida", detalle: "La foto debe ser JPG, PNG o WebP" };
    }
    const resultado = await agregarFotoDeProducto(db, entrada.productoId, { tipo, contenido });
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
