"use server";
import { z } from "zod";
import { destacadosEnElInicio, productosPorParteEnLaTienda, productosPorVitrina, resultadosMaximosDeBusqueda } from "@/config/tienda";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { buscarProductos, leerProductosDelCarrito, listarCatalogo, listarCategoriasDeCatalogo, listarDisponiblesHoy, obtenerFichaDeProducto, type ProductoDeCatalogo } from "@/datos/inventario/catalogo";
import { evaluarCarrito } from "@/dominio/carrito";
import { listarSucursales } from "@/datos/sucursales";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { disponibilidadDeProducto, elegirDestacados, enlaceDeWhatsapp, filasDeDatos, ordenarComoEnLaConfiguracion } from "@/dominio/tienda";
import { escaparateDelComercio } from "@/datos/escaparate";
import { fotoDeSku, promocionesVigentes } from "@/dominio/escaparate";
import { definirAccionPublica } from "../definir-accion";
import { fotosDeProductos } from "../fotos-de-productos";

const codigoDeCategoria = z.string().regex(/^[a-z][a-z0-9_]*$/);

function aTarjeta(producto: ProductoDeCatalogo, icono: string | undefined, fotos: ReadonlyMap<string, string>) {
  return {
    id: producto.id,
    sku: producto.sku,
    nombre: producto.nombre,
    categoria: producto.categoria,
    icono: icono ?? null,
    foto: fotoDeSku(fotos, producto.sku),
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
      datos: ordenarComoEnLaConfiguracion(categorias, ajustes.ordenDeCategorias).map((categoria) => ({
        ...categoria,
        icono: ajustes.iconosDeCategoria[categoria.nombre] ?? null,
      })),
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
      datos: ordenarComoEnLaConfiguracion(
        sucursales,
        ajustes.sucursales.map((s) => s.codigo),
      ).map((sucursal) => {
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
    const [ajustes, fotos] = await Promise.all([ajustesDelPanelDelComercio(db), fotosDeProductos()]);
    const icono = ajustes.iconosDeCategoria[parte.categoria.nombre];
    const ultimo = parte.productos.at(-1);
    return {
      ok: true,
      datos: {
        categoria: { ...parte.categoria, icono: icono ?? null },
        total: parte.total,
        productos: parte.productos.map((producto) => aTarjeta(producto, icono, fotos)),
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
    const [ajustes, fotos] = await Promise.all([ajustesDelPanelDelComercio(db), fotosDeProductos()]);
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
        foto: fotoDeSku(fotos, ficha.sku),
        precio,
        precioCentavos: ficha.precioCentavos,
        tipo: ficha.porUnidad ? ("unidad" as const) : ("cantidad" as const),
        disponibilidad: disponibilidadDeProducto({ total, enSucursal: null }),
        sucursales: ordenarComoEnLaConfiguracion(
          ficha.porSucursal,
          ajustes.sucursales.map((s) => s.codigo),
        ).map((s) => ({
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

const maximoDeLineasEnElCarrito = 20;
const maximoPorLineaEnElCarrito = 50;

/** Tienda · Revisar el carrito: precios, existencias y total calculados por el servidor, sin iniciar sesión */
export const validarCarritoDeLaTienda = definirAccionPublica({
  entrada: z.object({
    lineas: z
      .array(
        z.object({
          productoId: z.uuid(),
          cantidad: z.number().int().min(1).max(maximoPorLineaEnElCarrito),
          precioVisto: z.number().int().nonnegative().optional(),
        }),
      )
      .max(maximoDeLineasEnElCarrito),
  }),
  async ejecutar({ entrada, db }) {
    const ids = [...new Set(entrada.lineas.map((linea) => linea.productoId))];
    const [{ productos, sucursales }, ajustes] = await Promise.all([leerProductosDelCarrito(db, ids, new Date()), ajustesDelPanelDelComercio(db)]);
    const evaluado = evaluarCarrito(entrada.lineas, productos, sucursales.map((s) => s.id));
    const dinero = (valor: number) => formatearUsd(centavos(valor));
    return {
      ok: true,
      datos: {
        lineas: evaluado.lineas.map((linea) => {
          const producto = productos.get(linea.productoId);
          return {
            productoId: linea.productoId,
            nombre: producto?.nombre ?? null,
            icono: producto === undefined ? null : (ajustes.iconosDeCategoria[producto.categoria] ?? null),
            tipo: producto?.porUnidad === true ? ("unidad" as const) : ("cantidad" as const),
            cantidad: linea.cantidad,
            estado: linea.estado,
            maximo: linea.maximo,
            precio: producto === undefined ? null : dinero(producto.precioCentavos),
            precioCentavos: producto?.precioCentavos ?? null,
            subtotal: linea.estado === "ok" ? dinero(linea.subtotalCentavos) : null,
            precioCambio:
              linea.precioCambio === null
                ? null
                : { antes: dinero(linea.precioCambio.antes), ahora: dinero(linea.precioCambio.ahora), ahoraCentavos: linea.precioCambio.ahora },
          };
        }),
        total: dinero(evaluado.totalCentavos),
        sucursalesConTodo: sucursales.filter((s) => evaluado.sucursalesConTodo.includes(s.id)).map((s) => ({ id: s.id, nombre: s.nombre })),
        puedeContinuar: evaluado.puedeContinuar,
      },
    };
  },
});

/** Tienda · Ver los productos destacados del inicio, sin iniciar sesión */
export const destacadosDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const [productos, ajustes, categorias, fotos] = await Promise.all([
      listarDisponiblesHoy(db, 60, new Date()),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, new Date()),
      fotosDeProductos(),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    const elegidos = elegirDestacados(
      productos.map((producto) => ({ producto, categoria: producto.categoria, disponible: true })),
      destacadosEnElInicio,
    );
    return {
      ok: true,
      datos: elegidos.map(({ producto }) => aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""], fotos)),
    };
  },
});

/** Tienda · Buscar productos por nombre, SKU o categoría, sin iniciar sesión */
export const buscarEnLaTienda = definirAccionPublica({
  entrada: z.object({ texto: z.string().trim().min(1).max(80) }),
  async ejecutar({ entrada, db }) {
    const [productos, ajustes, categorias, fotos] = await Promise.all([
      buscarProductos(db, entrada.texto, resultadosMaximosDeBusqueda, new Date()),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, new Date()),
      fotosDeProductos(),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    return {
      ok: true,
      datos: {
        texto: entrada.texto,
        productos: productos.map((producto) => aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""], fotos)),
      },
    };
  },
});

/** Tienda · Ver unos pocos productos de cada categoría para la portada, sin iniciar sesión */
export const vitrinasDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const ahora = new Date();
    const [categorias, ajustes, fotos] = await Promise.all([listarCategoriasDeCatalogo(db, ahora), ajustesDelPanelDelComercio(db), fotosDeProductos()]);
    const conProductos = ordenarComoEnLaConfiguracion(categorias, ajustes.ordenDeCategorias).filter((categoria) => categoria.productos > 0);
    const partes = await Promise.all(
      conProductos.map((categoria) => listarCatalogo(db, { categoria: categoria.codigo, soloDisponibleHoy: false, limite: productosPorVitrina }, ahora)),
    );
    return {
      ok: true,
      datos: partes.flatMap((parte) => {
        if (parte === null || parte.productos.length === 0) return [];
        const icono = ajustes.iconosDeCategoria[parte.categoria.nombre];
        return [
          {
            categoria: { ...parte.categoria, icono: icono ?? null },
            total: parte.total,
            productos: parte.productos.map((producto) => aTarjeta(producto, icono, fotos)),
          },
        ];
      }),
    };
  },
});

/** Tienda · Ver el anuncio, las promociones vigentes, beneficios, garantía, pagos y redes de la portada, sin iniciar sesión */
export const escaparateDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const [escaparate, ajustes] = await Promise.all([escaparateDelComercio(db), ajustesDelPanelDelComercio(db)]);
    const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: ajustes.zonaHoraria, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    return {
      ok: true,
      datos: { ...escaparate, promociones: promocionesVigentes(escaparate.promociones, hoy), whatsapp: enlaceDeWhatsapp(ajustes.tienda.whatsapp, "Hola, quiero información") },
    };
  },
});
