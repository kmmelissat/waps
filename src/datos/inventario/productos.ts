import { and, asc, eq, ne, sql } from "drizzle-orm";
import { validarAtributos, type Atributos, type DefinicionDeCampo } from "@/dominio/atributos";
import { leerColores, leerEspecificaciones, type ColorDeProducto, type Especificacion } from "@/dominio/ficha-de-producto";
import type { Ejecutor } from "../cliente";
import { campoDefinicion, categoria, movimientoInventario, producto, productoFoto, proveedor } from "../esquema";
import { rechazo, type Rechazo } from "./resultado";

export const diasDeVentasDelProducto = 30;
export const maximoDeFotosPorProducto = 8;
export const bytesMaximosDeUnaFoto = 4_000_000;
export const tiposDeFotoPermitidos = ["image/jpeg", "image/png", "image/webp"] as const;

export interface DatosDeProducto {
  readonly sku: string;
  readonly nombre: string;
  readonly categoriaId: string;
  readonly proveedorId: string | null;
  readonly precioCentavos: number;
  readonly costoCentavos: number | null;
  readonly descripcion: string | null;
  readonly activo: boolean;
  readonly atributos: Atributos;
  readonly colores: readonly ColorDeProducto[];
  readonly especificaciones: readonly Especificacion[];
}

export interface CategoriaParaFormulario {
  readonly id: string;
  readonly codigo: string;
  readonly nombre: string;
  readonly campos: readonly DefinicionDeCampo[];
}

export interface ProductoParaEditar extends Omit<DatosDeProducto, "costoCentavos"> {
  readonly id: string;
  readonly costoCentavos: number;
  readonly costoEditable: boolean;
}

export interface ProductoDeLaLista {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
  readonly disponibles: number;
  readonly vendidos: number;
  readonly activo: boolean;
  readonly fotoId: string | null;
}

export interface FichaDelProducto {
  readonly fotos: readonly { readonly id: string; readonly color: string | null }[];
  readonly existencias: readonly { readonly sucursalId: string; readonly sucursal: string; readonly disponible: number; readonly reservada: number }[];
  readonly ventas: {
    readonly unidades: number;
    readonly ingresosCentavos: number;
    readonly recientes: readonly { readonly codigo: string; readonly estado: string; readonly cantidad: number; readonly precioCentavos: number; readonly pagadoEn: Date }[];
  };
  readonly movimientos: readonly { readonly id: string; readonly tipo: string; readonly cantidad: number; readonly sucursal: string; readonly motivo: string | null; readonly creadoEn: Date }[];
}

export interface FotoGuardada {
  readonly tipo: string;
  readonly contenido: Buffer;
}

type Resultado = { readonly ok: true; readonly id: string } | Rechazo;

/** Productos · Leer los campos propios que define una categoría */
export async function camposDeCategoria(ejecutor: Ejecutor, categoriaId: string): Promise<DefinicionDeCampo[]> {
  const filas = await ejecutor.select().from(campoDefinicion).where(eq(campoDefinicion.categoriaId, categoriaId)).orderBy(asc(campoDefinicion.creadoEn), asc(campoDefinicion.clave));
  return filas.map((fila) => ({
    clave: fila.clave,
    etiqueta: fila.etiqueta,
    tipo: fila.tipo as DefinicionDeCampo["tipo"],
    obligatorio: fila.obligatorio,
    unico: fila.unico,
    opciones: Array.isArray(fila.opciones) ? (fila.opciones as string[]) : undefined,
  }));
}

async function skuYaExiste(ejecutor: Ejecutor, sku: string, exceptoId: string | null): Promise<boolean> {
  const mismo = sql`upper(${producto.sku}) = ${sku.toUpperCase()}`;
  const filas = await ejecutor
    .select({ id: producto.id })
    .from(producto)
    .where(exceptoId === null ? mismo : and(mismo, ne(producto.id, exceptoId)))
    .limit(1);
  return filas.length > 0;
}

async function proveedorExiste(ejecutor: Ejecutor, id: string | null): Promise<boolean> {
  if (id === null) {
    return true;
  }
  const filas = await ejecutor.select({ id: proveedor.id }).from(proveedor).where(eq(proveedor.id, id)).limit(1);
  return filas.length > 0;
}

async function tieneMovimientos(ejecutor: Ejecutor, productoId: string): Promise<boolean> {
  const filas = await ejecutor.select({ id: movimientoInventario.id }).from(movimientoInventario).where(eq(movimientoInventario.productoId, productoId)).limit(1);
  return filas.length > 0;
}

/** Productos · Ver las categorías con sus campos propios y los proveedores para el formulario */
export async function datosParaFormularioDeProducto(
  ejecutor: Ejecutor,
): Promise<{ readonly categorias: CategoriaParaFormulario[]; readonly proveedores: { readonly id: string; readonly nombre: string }[] }> {
  const [categorias, proveedores] = await Promise.all([
    ejecutor.select({ id: categoria.id, codigo: categoria.codigo, nombre: categoria.nombre }).from(categoria).orderBy(asc(categoria.nombre)),
    ejecutor.select({ id: proveedor.id, nombre: proveedor.nombre }).from(proveedor).orderBy(asc(proveedor.nombre)),
  ]);
  const conCampos = await Promise.all(categorias.map(async (fila) => ({ ...fila, campos: await camposDeCategoria(ejecutor, fila.id) })));
  return { categorias: conCampos, proveedores };
}

/** Productos · Listar todos los productos, activos o no, con existencias, ventas de los últimos 30 días y su primera foto */
export async function listarProductosParaAdministrar(ejecutor: Ejecutor, ahora: Date): Promise<ProductoDeLaLista[]> {
  const desde = new Date(ahora.getTime() - diasDeVentasDelProducto * 86_400_000);
  const filas = await ejecutor.execute<{
    id: string;
    sku: string;
    nombre: string;
    categoria: string;
    precio: number;
    costo: number;
    activo: boolean;
    disponibles: number;
    vendidos: number;
    foto_id: string | null;
  }>(sql`
    select p.id, p.sku, p.nombre, c.nombre as categoria, p.precio_centavos as precio, p.costo_promedio_centavos as costo, p.activo,
           (case when c.rastreo = 'por_cantidad'
                 then coalesce((select sum(e.cantidad - e.reservada) from existencia e where e.producto_id = p.id), 0)
                 else (select count(*) from unidad u where u.producto_id = p.id and u.estado = 'disponible')
            end)::int as disponibles,
           coalesce((select sum(pl.cantidad)
                     from pedido_linea pl
                     join pedido pe on pe.id = pl.pedido_id
                     where pl.producto_id = p.id and pe.estado <> 'cancelado'
                       and exists (select 1 from transicion_de_estado t
                                   where t.entidad = 'pedido' and t.entidad_id = pe.id and t.a = 'pagado' and t.creado_en >= ${desde.toISOString()}::timestamptz)), 0)::int as vendidos,
           (select f.id from producto_foto f where f.producto_id = p.id order by f.orden, f.creado_en limit 1) as foto_id
    from producto p
    join categoria c on c.id = p.categoria_id
    order by p.nombre, p.id
  `);
  return [...filas].map((fila) => ({
    id: fila.id,
    sku: fila.sku,
    nombre: fila.nombre,
    categoria: fila.categoria,
    precioCentavos: fila.precio,
    costoCentavos: fila.costo,
    disponibles: fila.disponibles,
    vendidos: fila.vendidos,
    activo: fila.activo,
    fotoId: fila.foto_id,
  }));
}

/** Productos · Leer un producto con todo lo que se edita en el formulario */
export async function leerProductoParaEditar(ejecutor: Ejecutor, id: string): Promise<ProductoParaEditar | null> {
  const [fila] = await ejecutor.select().from(producto).where(eq(producto.id, id));
  if (fila === undefined) {
    return null;
  }
  return {
    id: fila.id,
    sku: fila.sku,
    nombre: fila.nombre,
    categoriaId: fila.categoriaId,
    proveedorId: fila.proveedorId,
    precioCentavos: fila.precioCentavos,
    costoCentavos: fila.costoPromedioCentavos,
    costoEditable: !(await tieneMovimientos(ejecutor, id)),
    descripcion: fila.descripcion,
    activo: fila.activo,
    atributos: fila.atributos as Atributos,
    colores: leerColores(fila.colores),
    especificaciones: leerEspecificaciones(fila.especificaciones),
  };
}

/** Productos · Ver las fotos, existencias por sucursal, ventas de 30 días y últimos movimientos de un producto */
export async function fichaDeProducto(ejecutor: Ejecutor, id: string, ahora: Date): Promise<FichaDelProducto> {
  const desde = new Date(ahora.getTime() - diasDeVentasDelProducto * 86_400_000).toISOString();
  const pagado = sql`exists (select 1 from transicion_de_estado t where t.entidad = 'pedido' and t.entidad_id = pe.id and t.a = 'pagado' and t.creado_en >= ${desde}::timestamptz)`;
  const [fotos, existencias, resumen, recientes, movimientos] = await Promise.all([
    ejecutor.select({ id: productoFoto.id, color: productoFoto.color }).from(productoFoto).where(eq(productoFoto.productoId, id)).orderBy(asc(productoFoto.orden), asc(productoFoto.creadoEn)),
    ejecutor.execute<{ sucursal_id: string; sucursal: string; disponible: number; reservada: number }>(sql`
      select s.id as sucursal_id, s.nombre as sucursal,
             (case when c.rastreo = 'por_cantidad' then coalesce(e.cantidad - e.reservada, 0)
                   else (select count(*) from unidad u where u.producto_id = p.id and u.sucursal_id = s.id and u.estado = 'disponible') end)::int as disponible,
             (case when c.rastreo = 'por_cantidad' then coalesce(e.reservada, 0)
                   else (select count(*) from unidad u where u.producto_id = p.id and u.sucursal_id = s.id and u.estado = 'reservada') end)::int as reservada
      from producto p
      join categoria c on c.id = p.categoria_id
      cross join sucursal s
      left join existencia e on e.producto_id = p.id and e.sucursal_id = s.id
      where p.id = ${id}::uuid
      order by s.nombre
    `),
    ejecutor.execute<{ unidades: number; ingresos: number }>(sql`
      select coalesce(sum(pl.cantidad), 0)::int as unidades, coalesce(sum(pl.cantidad * pl.precio_centavos), 0)::int as ingresos
      from pedido_linea pl join pedido pe on pe.id = pl.pedido_id
      where pl.producto_id = ${id}::uuid and pe.estado <> 'cancelado' and ${pagado}
    `),
    ejecutor.execute<{ codigo: string; estado: string; cantidad: number; precio: number; pagado_en: Date }>(sql`
      select pe.codigo, pe.estado, pl.cantidad, pl.precio_centavos as precio,
             (select min(t.creado_en) from transicion_de_estado t where t.entidad = 'pedido' and t.entidad_id = pe.id and t.a = 'pagado') as pagado_en
      from pedido_linea pl join pedido pe on pe.id = pl.pedido_id
      where pl.producto_id = ${id}::uuid and pe.estado <> 'cancelado' and ${pagado}
      order by pagado_en desc
      limit 10
    `),
    ejecutor.execute<{ id: string; tipo: string; cantidad: number; sucursal: string; motivo: string | null; creado_en: Date }>(sql`
      select m.id, m.tipo, m.cantidad, s.nombre as sucursal, m.motivo, m.creado_en
      from movimiento_inventario m join sucursal s on s.id = m.sucursal_id
      where m.producto_id = ${id}::uuid
      order by m.creado_en desc, m.id
      limit 20
    `),
  ]);
  const totales = [...resumen][0];
  return {
    fotos: fotos.map((foto) => ({ id: foto.id, color: foto.color })),
    existencias: [...existencias].map((fila) => ({ sucursalId: fila.sucursal_id, sucursal: fila.sucursal, disponible: fila.disponible, reservada: fila.reservada })),
    ventas: {
      unidades: totales?.unidades ?? 0,
      ingresosCentavos: totales?.ingresos ?? 0,
      recientes: [...recientes].map((fila) => ({ codigo: fila.codigo, estado: fila.estado, cantidad: fila.cantidad, precioCentavos: fila.precio, pagadoEn: new Date(fila.pagado_en) })),
    },
    movimientos: [...movimientos].map((fila) => ({ id: fila.id, tipo: fila.tipo, cantidad: fila.cantidad, sucursal: fila.sucursal, motivo: fila.motivo, creadoEn: new Date(fila.creado_en) })),
  };
}

/** Productos · Crear un producto nuevo con SKU único y campos propios válidos */
export async function crearProductoNuevo(ejecutor: Ejecutor, datos: DatosDeProducto): Promise<Resultado> {
  const [categoriaEncontrada] = await ejecutor.select({ id: categoria.id }).from(categoria).where(eq(categoria.id, datos.categoriaId));
  if (categoriaEncontrada === undefined || !(await proveedorExiste(ejecutor, datos.proveedorId))) {
    return rechazo("no_encontrado");
  }
  if (validarAtributos(await camposDeCategoria(ejecutor, datos.categoriaId), datos.atributos).length > 0) {
    return rechazo("atributos_invalidos");
  }
  if (await skuYaExiste(ejecutor, datos.sku, null)) {
    return rechazo("sku_repetido");
  }
  const { costoCentavos, ...resto } = datos;
  const [creado] = await ejecutor
    .insert(producto)
    .values({ ...resto, costoPromedioCentavos: costoCentavos ?? 0 })
    .returning({ id: producto.id });
  return creado === undefined ? rechazo("no_encontrado") : { ok: true, id: creado.id };
}

/** Productos · Editar un producto sin cambiar su categoría; el costo solo cambia si aún no tiene movimientos */
export async function editarProductoExistente(ejecutor: Ejecutor, id: string, datos: Omit<DatosDeProducto, "categoriaId">): Promise<Resultado> {
  const actual = await leerProductoParaEditar(ejecutor, id);
  if (actual === null || !(await proveedorExiste(ejecutor, datos.proveedorId))) {
    return rechazo("no_encontrado");
  }
  if (validarAtributos(await camposDeCategoria(ejecutor, actual.categoriaId), datos.atributos).length > 0) {
    return rechazo("atributos_invalidos");
  }
  if (await skuYaExiste(ejecutor, datos.sku, id)) {
    return rechazo("sku_repetido");
  }
  const { costoCentavos, ...resto } = datos;
  const cambiaElCosto = costoCentavos !== null && actual.costoEditable;
  await ejecutor
    .update(producto)
    .set({ ...resto, ...(cambiaElCosto ? { costoPromedioCentavos: costoCentavos } : {}), actualizadoEn: new Date() })
    .where(eq(producto.id, id));
  return { ok: true, id };
}

/** Productos · Agregar una foto al final de las fotos de un producto, hasta el máximo permitido */
export async function agregarFotoDeProducto(ejecutor: Ejecutor, productoId: string, foto: FotoGuardada & { readonly color?: string | null }): Promise<Resultado> {
  return ejecutor.transaction(async (tx) => {
    const [fila] = await tx.select({ id: producto.id, colores: producto.colores }).from(producto).where(eq(producto.id, productoId)).for("update");
    if (fila === undefined) {
      return rechazo("no_encontrado");
    }
    const color = nombreDeColorValido(fila.colores, foto.color ?? null);
    if (color === undefined) {
      return rechazo("color_invalido");
    }
    const [conteo] = await tx
      .select({ total: sql<number>`count(*)::int`, siguiente: sql<number>`coalesce(max(${productoFoto.orden}) + 1, 0)::int` })
      .from(productoFoto)
      .where(eq(productoFoto.productoId, productoId));
    if ((conteo?.total ?? 0) >= maximoDeFotosPorProducto) {
      return rechazo("demasiadas_fotos");
    }
    const [creada] = await tx
      .insert(productoFoto)
      .values({ productoId, orden: conteo?.siguiente ?? 0, color, tipo: foto.tipo, contenido: foto.contenido, tamano: foto.contenido.length })
      .returning({ id: productoFoto.id });
    return creada === undefined ? rechazo("no_encontrado") : { ok: true, id: creada.id };
  });
}

function nombreDeColorValido(coloresGuardados: unknown, color: string | null): string | null | undefined {
  if (color === null || color.trim() === "") {
    return null;
  }
  return leerColores(coloresGuardados).find((candidato) => candidato.nombre.toLowerCase() === color.trim().toLowerCase())?.nombre;
}

/** Productos · Asignar una foto a uno de los colores del producto, o dejarla general con null */
export async function cambiarColorDeFoto(ejecutor: Ejecutor, productoId: string, fotoId: string, color: string | null): Promise<Resultado> {
  const [fila] = await ejecutor.select({ colores: producto.colores }).from(producto).where(eq(producto.id, productoId));
  if (fila === undefined) {
    return rechazo("no_encontrado");
  }
  const valido = nombreDeColorValido(fila.colores, color);
  if (valido === undefined) {
    return rechazo("color_invalido");
  }
  const cambiadas = await ejecutor
    .update(productoFoto)
    .set({ color: valido, actualizadoEn: new Date() })
    .where(and(eq(productoFoto.id, fotoId), eq(productoFoto.productoId, productoId)))
    .returning({ id: productoFoto.id });
  return cambiadas.length === 0 ? rechazo("no_encontrado") : { ok: true, id: productoId };
}

/** Productos · Leer las fotos de un producto con su color, en orden, para la tienda */
export async function fotosDeProductoConColor(ejecutor: Ejecutor, productoId: string): Promise<readonly { readonly id: string; readonly color: string | null }[]> {
  return ejecutor.select({ id: productoFoto.id, color: productoFoto.color }).from(productoFoto).where(eq(productoFoto.productoId, productoId)).orderBy(asc(productoFoto.orden), asc(productoFoto.creadoEn));
}

/** Productos · Leer el id de la primera foto subida de cada producto, por SKU */
export async function primerasFotosPorSku(ejecutor: Ejecutor): Promise<ReadonlyMap<string, string>> {
  const filas = await ejecutor.execute<{ sku: string; foto_id: string }>(sql`
    select distinct on (f.producto_id) p.sku, f.id as foto_id
    from producto_foto f
    join producto p on p.id = f.producto_id
    order by f.producto_id, f.orden, f.creado_en
  `);
  return new Map([...filas].map((fila) => [fila.sku.toLowerCase(), fila.foto_id] as const));
}

/** Productos · Quitar una foto de un producto */
export async function quitarFotoDeProducto(ejecutor: Ejecutor, productoId: string, fotoId: string): Promise<Resultado> {
  const borradas = await ejecutor
    .delete(productoFoto)
    .where(and(eq(productoFoto.id, fotoId), eq(productoFoto.productoId, productoId)))
    .returning({ id: productoFoto.id });
  return borradas.length === 0 ? rechazo("no_encontrado") : { ok: true, id: productoId };
}

/** Productos · Poner una foto como la principal, la primera que se ve */
export async function hacerFotoPrincipal(ejecutor: Ejecutor, productoId: string, fotoId: string): Promise<Resultado> {
  return ejecutor.transaction(async (tx) => {
    const fotos = await tx.select({ id: productoFoto.id }).from(productoFoto).where(eq(productoFoto.productoId, productoId)).orderBy(asc(productoFoto.orden), asc(productoFoto.creadoEn)).for("update");
    if (!fotos.some((foto) => foto.id === fotoId)) {
      return rechazo("no_encontrado");
    }
    const ordenadas = [fotoId, ...fotos.map((foto) => foto.id).filter((otra) => otra !== fotoId)];
    for (const [orden, idDeFoto] of ordenadas.entries()) {
      await tx.update(productoFoto).set({ orden }).where(eq(productoFoto.id, idDeFoto));
    }
    return { ok: true, id: productoId };
  });
}

/** Productos · Leer los bytes de una foto para mostrarla */
export async function leerFotoDeProducto(ejecutor: Ejecutor, fotoId: string): Promise<(FotoGuardada & { readonly actualizadoEn: Date }) | null> {
  const [fila] = await ejecutor.select({ tipo: productoFoto.tipo, contenido: productoFoto.contenido, actualizadoEn: productoFoto.actualizadoEn }).from(productoFoto).where(eq(productoFoto.id, fotoId));
  return fila ?? null;
}
