import { sql } from "drizzle-orm";
import type { Ejecutor } from "../cliente";
import type { CriterioDeColeccion } from "@/config/escaparate";
import type { ProductoDelCarrito } from "@/dominio/carrito";
import { leerColores, leerEspecificaciones, type ColorDeProducto, type Especificacion } from "@/dominio/ficha-de-producto";
import { vencerPedidosSegunPlazoDelComercio } from "../pedidos/vencer-sin-pagar";
import { fotosDeProductoConColor } from "./productos";

export interface CategoriaDeCatalogo {
  readonly codigo: string;
  readonly nombre: string;
  readonly productos: number;
  readonly disponibles: number;
}

export interface ProductoDeCatalogo {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: string;
  readonly precioCentavos: number;
  readonly total: number;
  readonly enSucursal: number | null;
}

export interface FiltroDeCatalogo {
  readonly categoria: string;
  readonly sucursalId?: string | undefined;
  readonly soloDisponibleHoy: boolean;
  readonly despuesDe?: { readonly nombre: string; readonly id: string } | undefined;
  readonly limite: number;
}

export interface ParteDeCatalogo {
  readonly categoria: { readonly codigo: string; readonly nombre: string };
  readonly total: number;
  readonly productos: readonly ProductoDeCatalogo[];
  readonly hayMas: boolean;
}

const existenciasDeHoy = sql`
  select e.producto_id, e.sucursal_id, (e.cantidad - e.reservada)::int as disponible
  from existencia e
  join producto pe on pe.id = e.producto_id
  join categoria ce on ce.id = pe.categoria_id and ce.rastreo = 'por_cantidad'
  where e.cantidad - e.reservada > 0
  union all
  select u.producto_id, u.sucursal_id, count(*)::int as disponible
  from unidad u
  where u.estado = 'disponible'
  group by u.producto_id, u.sucursal_id
`;

function porProducto(sucursalId: string | undefined) {
  const sucursal = sucursalId === undefined ? sql`null::uuid` : sql`${sucursalId}::uuid`;
  return sql`
    select producto_id,
           sum(disponible)::int as total,
           coalesce(sum(disponible) filter (where sucursal_id = ${sucursal}), 0)::int as en_sucursal
    from (${existenciasDeHoy}) existencias_de_hoy
    group by producto_id
  `;
}

/** Tienda · Buscar productos activos por nombre, SKU o nombre de categoría, sin distinguir mayúsculas */
export async function buscarProductos(ejecutor: Ejecutor, texto: string, limite: number, ahora: Date): Promise<ProductoDeCatalogo[]> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const patron = `%${texto.replace(/[\\%_]/g, "\\$&")}%`;
  const filas = await ejecutor.execute<FilaDeProducto>(sql`
    select p.id, p.sku, p.nombre, c.codigo as categoria, p.precio_centavos as precio,
           coalesce(pp.total, 0)::int as total, 0 as en_sucursal
    from producto p
    join categoria c on c.id = p.categoria_id
    left join (${porProducto(undefined)}) pp on pp.producto_id = p.id
    where p.activo and (p.nombre ilike ${patron} or p.sku ilike ${patron} or c.nombre ilike ${patron})
    order by p.nombre, p.id
    limit ${limite}
  `);
  return [...filas].map((fila) => aProducto(fila, false));
}

/** Tienda · Ver las categorías con cuántos productos tienen y cuántos hay hoy */
export async function listarCategoriasDeCatalogo(ejecutor: Ejecutor, ahora: Date): Promise<CategoriaDeCatalogo[]> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const filas = await ejecutor.execute<{ codigo: string; nombre: string; productos: number; disponibles: number }>(sql`
    select c.codigo, c.nombre,
           count(p.id)::int as productos,
           count(pp.producto_id)::int as disponibles
    from categoria c
    left join producto p on p.categoria_id = c.id and p.activo
    left join (${porProducto(undefined)}) pp on pp.producto_id = p.id
    group by c.id
    order by c.nombre
  `);
  return [...filas].map((fila) => ({ codigo: fila.codigo, nombre: fila.nombre, productos: fila.productos, disponibles: fila.disponibles }));
}

type FilaDeProducto = {
  id: string;
  sku: string;
  nombre: string;
  categoria: string;
  precio: number;
  total: number;
  en_sucursal: number;
};

function aProducto(fila: FilaDeProducto, conSucursal: boolean): ProductoDeCatalogo {
  return {
    id: fila.id,
    sku: fila.sku,
    nombre: fila.nombre,
    categoria: fila.categoria,
    precioCentavos: fila.precio,
    total: fila.total,
    enSucursal: conSucursal ? fila.en_sucursal : null,
  };
}

/** Tienda · Ver una parte de los productos de una categoría, con su disponibilidad */
export async function listarCatalogo(ejecutor: Ejecutor, filtro: FiltroDeCatalogo, ahora: Date): Promise<ParteDeCatalogo | null> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const [categoria] = [
    ...(await ejecutor.execute<{ codigo: string; nombre: string }>(sql`select codigo, nombre from categoria where codigo = ${filtro.categoria}`)),
  ];
  if (categoria === undefined) {
    return null;
  }
  const conSucursal = filtro.sucursalId !== undefined;
  const soloHoy = !filtro.soloDisponibleHoy
    ? sql`true`
    : conSucursal
      ? sql`coalesce(pp.en_sucursal, 0) > 0`
      : sql`coalesce(pp.total, 0) > 0`;
  const desde = sql`
    from producto p
    join categoria c on c.id = p.categoria_id
    left join (${porProducto(filtro.sucursalId)}) pp on pp.producto_id = p.id
    where c.codigo = ${filtro.categoria} and p.activo and ${soloHoy}
  `;
  const [conteo] = [...(await ejecutor.execute<{ total: number }>(sql`select count(*)::int as total ${desde}`))];
  const despues =
    filtro.despuesDe === undefined ? sql`true` : sql`(p.nombre, p.id) > (${filtro.despuesDe.nombre}, ${filtro.despuesDe.id}::uuid)`;
  const filas = await ejecutor.execute<FilaDeProducto>(sql`
    select p.id, p.sku, p.nombre, c.codigo as categoria, p.precio_centavos as precio,
           coalesce(pp.total, 0)::int as total, coalesce(pp.en_sucursal, 0)::int as en_sucursal
    ${desde} and ${despues}
    order by p.nombre, p.id
    limit ${filtro.limite + 1}
  `);
  const todas = [...filas];
  return {
    categoria: { codigo: categoria.codigo, nombre: categoria.nombre },
    total: conteo?.total ?? 0,
    productos: todas.slice(0, filtro.limite).map((fila) => aProducto(fila, conSucursal)),
    hayMas: todas.length > filtro.limite,
  };
}

/** Tienda · Leer los productos activos de un carrito con lo disponible en cada sucursal */
export async function leerProductosDelCarrito(
  ejecutor: Ejecutor,
  ids: readonly string[],
  ahora: Date,
): Promise<{ readonly productos: Map<string, ProductoDelCarrito>; readonly sucursales: readonly { readonly id: string; readonly nombre: string }[] }> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const sucursales = [...(await ejecutor.execute<{ id: string; nombre: string }>(sql`select id, nombre from sucursal order by nombre`))];
  if (ids.length === 0) {
    return { productos: new Map(), sucursales };
  }
  const lista = sql.join(ids.map((id) => sql`${id}::uuid`), sql`, `);
  const filas = await ejecutor.execute<{ id: string; sku: string; nombre: string; categoria: string; precio: number; por_unidad: boolean }>(sql`
    select p.id, p.sku, p.nombre, c.nombre as categoria, p.precio_centavos as precio, (c.rastreo = 'por_unidad') as por_unidad
    from producto p
    join categoria c on c.id = p.categoria_id
    where p.activo and p.id in (${lista})
  `);
  const existencias = await ejecutor.execute<{ producto_id: string; sucursal_id: string; disponible: number }>(sql`
    select h.producto_id, h.sucursal_id, h.disponible
    from (${existenciasDeHoy}) h
    where h.producto_id in (${lista})
  `);
  const productos = new Map<string, ProductoDelCarrito>();
  for (const fila of filas) {
    const porSucursal: Record<string, number> = {};
    for (const existencia of existencias) {
      if (existencia.producto_id === fila.id) {
        porSucursal[existencia.sucursal_id] = existencia.disponible;
      }
    }
    productos.set(fila.id, { id: fila.id, sku: fila.sku, nombre: fila.nombre, categoria: fila.categoria, precioCentavos: fila.precio, porUnidad: fila.por_unidad, disponiblePorSucursal: porSucursal });
  }
  return { productos, sucursales };
}

export interface FichaDeProducto {
  readonly id: string;
  readonly sku: string;
  readonly nombre: string;
  readonly categoria: { readonly codigo: string; readonly nombre: string };
  readonly precioCentavos: number;
  readonly porUnidad: boolean;
  readonly atributos: Readonly<Record<string, unknown>>;
  readonly descripcion: string | null;
  readonly colores: readonly ColorDeProducto[];
  readonly especificaciones: readonly Especificacion[];
  readonly fotos: readonly { readonly id: string; readonly color: string | null }[];
  readonly porSucursal: readonly { readonly id: string; readonly codigo: string; readonly nombre: string; readonly disponible: number }[];
}

/** Tienda · Ver un producto activo con lo disponible en cada sucursal, sin identificadores de equipo */
export async function obtenerFichaDeProducto(ejecutor: Ejecutor, id: string, ahora: Date): Promise<FichaDeProducto | null> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const [producto] = [
    ...(await ejecutor.execute<{ id: string; sku: string; nombre: string; precio: number; atributos: Record<string, unknown>; descripcion: string | null; colores: unknown; especificaciones: unknown; codigo: string; categoria: string; por_unidad: boolean }>(sql`
      select p.id, p.sku, p.nombre, p.precio_centavos as precio, p.atributos, p.descripcion, p.colores, p.especificaciones, c.codigo, c.nombre as categoria, (c.rastreo = 'por_unidad') as por_unidad
      from producto p
      join categoria c on c.id = p.categoria_id
      where p.id = ${id}::uuid and p.activo
    `)),
  ];
  if (producto === undefined) {
    return null;
  }
  const sucursales = await ejecutor.execute<{ id: string; codigo: string; nombre: string; disponible: number }>(sql`
    select s.id, s.codigo, s.nombre, coalesce(h.disponible, 0)::int as disponible
    from sucursal s
    left join (${existenciasDeHoy}) h on h.sucursal_id = s.id and h.producto_id = ${id}::uuid
    order by s.nombre
  `);
  return {
    id: producto.id,
    sku: producto.sku,
    nombre: producto.nombre,
    categoria: { codigo: producto.codigo, nombre: producto.categoria },
    precioCentavos: producto.precio,
    porUnidad: producto.por_unidad,
    atributos: producto.atributos,
    descripcion: producto.descripcion,
    colores: leerColores(producto.colores),
    especificaciones: leerEspecificaciones(producto.especificaciones),
    fotos: await fotosDeProductoConColor(ejecutor, id),
    porSucursal: [...sucursales].map((s) => ({ id: s.id, codigo: s.codigo, nombre: s.nombre, disponible: s.disponible })),
  };
}

export interface ColeccionDeCatalogo {
  readonly productos: readonly ProductoDeCatalogo[];
  readonly total: number;
  readonly desdeCentavos: number | null;
}

/** Tienda · Ver los productos activos que cumplen el criterio de una colección de la portada */
export async function listarColeccion(ejecutor: Ejecutor, criterio: CriterioDeColeccion, limite: number, ahora: Date): Promise<ColeccionDeCatalogo> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const condicion = (() => {
    switch (criterio.tipo) {
      case "recientes":
        return sql`true`;
      case "categoria":
        return sql`c.codigo = ${criterio.codigo}`;
      case "precioHasta":
        return sql`p.precio_centavos <= ${criterio.centavos}`;
      case "modelos":
        return sql`p.nombre ilike ${`${criterio.texto.replace(/[\\%_]/g, "\\$&")}%`}`;
      case "condicion":
        return sql`exists (select 1 from unidad u where u.producto_id = p.id and u.estado = 'disponible' and u.condicion = ${criterio.condicion})`;
    }
  })();
  const orden = (() => {
    switch (criterio.tipo) {
      case "recientes":
        return sql`p.creado_en desc, p.nombre, p.id`;
      case "precioHasta":
        return sql`p.precio_centavos, p.nombre, p.id`;
      case "modelos":
        return sql`coalesce((substring(p.nombre from '[0-9]+'))::int, 0) desc, p.nombre, p.id`;
      case "categoria":
      case "condicion":
        return sql`p.nombre, p.id`;
    }
  })();
  const filas = await ejecutor.execute<FilaDeProducto & { total_filtrado: number; desde: number }>(sql`
    select p.id, p.sku, p.nombre, c.codigo as categoria, p.precio_centavos as precio,
           coalesce(pp.total, 0)::int as total, 0 as en_sucursal,
           (count(*) over ())::int as total_filtrado, (min(p.precio_centavos) over ())::int as desde
    from producto p
    join categoria c on c.id = p.categoria_id
    left join (${porProducto(undefined)}) pp on pp.producto_id = p.id
    where p.activo and ${condicion}
    order by ${orden}
    limit ${limite}
  `);
  const lista = [...filas];
  return {
    productos: lista.map((fila) => aProducto(fila, false)),
    total: lista[0]?.total_filtrado ?? 0,
    desdeCentavos: lista[0]?.desde ?? null,
  };
}

/** Tienda · Ver los productos con existencias hoy, los más caros primero */
export async function listarDisponiblesHoy(ejecutor: Ejecutor, limite: number, ahora: Date): Promise<ProductoDeCatalogo[]> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const filas = await ejecutor.execute<FilaDeProducto>(sql`
    select p.id, p.sku, p.nombre, c.codigo as categoria, p.precio_centavos as precio, pp.total::int as total, 0 as en_sucursal
    from producto p
    join categoria c on c.id = p.categoria_id
    join (${porProducto(undefined)}) pp on pp.producto_id = p.id
    where p.activo and pp.total > 0
    order by p.precio_centavos desc, p.nombre, p.id
    limit ${limite}
  `);
  return [...filas].map((fila) => aProducto(fila, false));
}

export interface ProductoDeMercadoLeido extends ProductoDeCatalogo {
  readonly categoriaNombre: string;
  readonly condiciones: readonly ("nuevo" | "usado")[];
  readonly atributos: Readonly<Record<string, unknown>>;
}

/** Tienda · Ver todos los productos activos con su categoría, existencias y condiciones disponibles */
export async function listarMercado(ejecutor: Ejecutor, limite: number, ahora: Date): Promise<ProductoDeMercadoLeido[]> {
  await vencerPedidosSegunPlazoDelComercio(ejecutor, ahora);
  const filas = await ejecutor.execute<FilaDeProducto & { categoria_nombre: string; condiciones: string[]; atributos: Record<string, unknown> }>(sql`
    select p.id, p.sku, p.nombre, p.atributos, c.codigo as categoria, c.nombre as categoria_nombre, p.precio_centavos as precio,
           coalesce(pp.total, 0)::int as total, 0 as en_sucursal,
           case when c.rastreo = 'por_cantidad' then array['nuevo']::text[]
                else coalesce((select array_agg(distinct u.condicion) from unidad u where u.producto_id = p.id and u.estado = 'disponible'), array[]::text[])
           end as condiciones
    from producto p
    join categoria c on c.id = p.categoria_id
    left join (${porProducto(undefined)}) pp on pp.producto_id = p.id
    where p.activo
    order by p.nombre, p.id
    limit ${limite}
  `);
  return [...filas].map((fila) => ({
    ...aProducto(fila, false),
    categoriaNombre: fila.categoria_nombre,
    atributos: fila.atributos,
    condiciones: fila.condiciones.filter((condicion): condicion is "nuevo" | "usado" => condicion === "nuevo" || condicion === "usado"),
  }));
}
