"use server";
import { z } from "zod";
import { destacadosEnElInicio, productosPorParteEnLaTienda } from "@/config/tienda";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { listarCatalogo, listarCategoriasDeCatalogo, listarDisponiblesHoy, obtenerFichaDeProducto, type ProductoDeCatalogo } from "@/datos/inventario/catalogo";
import { listarSucursales } from "@/datos/sucursales";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { disponibilidadDeProducto, elegirDestacados, enlaceDeWhatsapp, filasDeDatos } from "@/dominio/tienda";
import { definirAccionPublica } from "../definir-accion";

const codigoDeCategoria = z.string().regex(/^[a-z][a-z0-9_]*$/);

function aTarjeta(producto: ProductoDeCatalogo, icono: string | undefined) {
  return {
    id: producto.id,
    sku: producto.sku,
    nombre: producto.nombre,
    categoria: producto.categoria,
    icono: icono ?? null,
    precio: formatearUsd(centavos(producto.precioCentavos)),
    disponibilidad: disponibilidadDeProducto({ total: producto.total, enSucursal: producto.enSucursal }),
  };
}

/** Tienda · Ver el título y el subtítulo de la portada, sin iniciar sesión */
export const portadaDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const { tienda } = await ajustesDelPanelDelComercio(db);
    return { ok: true, datos: { titulo: tienda.titulo, subtitulo: tienda.subtitulo } };
  },
});

/** Tienda · Ver las categorías con sus productos, sin iniciar sesión */
export const categoriasDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const [categorias, ajustes] = await Promise.all([listarCategoriasDeCatalogo(db, new Date()), ajustesDelPanelDelComercio(db)]);
    return {
      ok: true,
      datos: categorias.map((categoria) => ({ ...categoria, icono: ajustes.iconosDeCategoria[categoria.nombre] ?? null })),
    };
  },
});

/** Tienda · Ver las sucursales con su dirección y horario, sin iniciar sesión */
export const sucursalesDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const [sucursales, ajustes] = await Promise.all([listarSucursales(db, "todas"), ajustesDelPanelDelComercio(db)]);
    return {
      ok: true,
      datos: sucursales.map((sucursal) => {
        const ficha = ajustes.sucursales.find((s) => s.codigo === sucursal.codigo);
        return { id: sucursal.id, nombre: sucursal.nombre, direccion: ficha?.direccion ?? null, horario: ficha?.horario ?? null };
      }),
    };
  },
});

/** Tienda · Ver una parte de los productos de una categoría, sin iniciar sesión */
export const catalogoDeLaTienda = definirAccionPublica({
  entrada: z.object({
    categoria: codigoDeCategoria,
    sucursalId: z.uuid().optional(),
    soloDisponibleHoy: z.boolean().optional(),
    despuesDe: z.object({ nombre: z.string().max(200), id: z.uuid() }).optional(),
  }),
  async ejecutar({ entrada, db }) {
    const parte = await listarCatalogo(
      db,
      {
        categoria: entrada.categoria,
        sucursalId: entrada.sucursalId,
        soloDisponibleHoy: entrada.soloDisponibleHoy ?? false,
        despuesDe: entrada.despuesDe,
        limite: productosPorParteEnLaTienda,
      },
      new Date(),
    );
    if (parte === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const ajustes = await ajustesDelPanelDelComercio(db);
    const icono = ajustes.iconosDeCategoria[parte.categoria.nombre];
    const ultimo = parte.productos.at(-1);
    return {
      ok: true,
      datos: {
        categoria: { ...parte.categoria, icono: icono ?? null },
        total: parte.total,
        productos: parte.productos.map((producto) => aTarjeta(producto, icono)),
        siguiente: parte.hayMas && ultimo !== undefined ? { nombre: ultimo.nombre, id: ultimo.id } : null,
      },
    };
  },
});

/** Tienda · Ver la ficha de un producto con su disponibilidad por sucursal, sin iniciar sesión */
export const productoDeLaTienda = definirAccionPublica({
  entrada: z.object({ id: z.uuid() }),
  async ejecutar({ entrada, db }) {
    const ficha = await obtenerFichaDeProducto(db, entrada.id, new Date());
    if (ficha === null) {
      return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    }
    const ajustes = await ajustesDelPanelDelComercio(db);
    const precio = formatearUsd(centavos(ficha.precioCentavos));
    const total = ficha.porSucursal.reduce((suma, sucursal) => suma + sucursal.disponible, 0);
    const fichas = new Map(ajustes.sucursales.map((s) => [s.codigo, s] as const));
    return {
      ok: true,
      datos: {
        id: ficha.id,
        sku: ficha.sku,
        nombre: ficha.nombre,
        categoria: ficha.categoria,
        icono: ajustes.iconosDeCategoria[ficha.categoria.nombre] ?? null,
        precio,
        disponibilidad: disponibilidadDeProducto({ total, enSucursal: null }),
        sucursales: ficha.porSucursal.map((s) => ({
          id: s.id,
          nombre: s.nombre,
          direccion: fichas.get(s.codigo)?.direccion ?? null,
          horario: fichas.get(s.codigo)?.horario ?? null,
          disponible: s.disponible,
        })),
        datos: filasDeDatos(ajustes.camposDeCategoria[ficha.categoria.codigo] ?? [], ficha.atributos),
        whatsapp: enlaceDeWhatsapp(ajustes.tienda.whatsapp, `Hola, me interesa: ${ficha.nombre} (${precio})`),
      },
    };
  },
});

/** Tienda · Ver los productos destacados del inicio, sin iniciar sesión */
export const destacadosDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const [productos, ajustes, categorias] = await Promise.all([
      listarDisponiblesHoy(db, 60, new Date()),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, new Date()),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    const elegidos = elegirDestacados(
      productos.map((producto) => ({ producto, categoria: producto.categoria, disponible: true })),
      destacadosEnElInicio,
    );
    return {
      ok: true,
      datos: elegidos.map(({ producto }) => aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""])),
    };
  },
});
