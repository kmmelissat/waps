"use server";
import { z } from "zod";
import { destacadosEnElInicio, productosPorColeccion, productosPorParteEnLaTienda, productosMaximosDelMercado, productosPorVitrina, resultadosMaximosDeBusqueda } from "@/config/tienda";
import { ajustesDelPanelDelComercio } from "@/datos/comercio";
import { buscarProductos, leerProductosDelCarrito, listarCatalogo, listarCategoriasDeCatalogo, listarColeccion, listarDisponiblesHoy, listarMercado, obtenerFichaDeProducto, type ProductoDeCatalogo } from "@/datos/inventario/catalogo";
import { aplicarOfertasAlCarrito, evaluarCarrito } from "@/dominio/carrito";
import { listarSucursales } from "@/datos/sucursales";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { capacidadDelNombre, contarFacetas, filtrarMercado, leerFiltrosDelMercado, marcaDelProducto, precioDeOferta } from "@/dominio/mercado";
import { opcionesDeCuotas, productosParecidos } from "@/dominio/ficha-de-producto";
import { modeloDelNombre, versionesDelModelo } from "@/dominio/versiones";
import { disponibilidadDeProducto, elegirDestacados, enlaceDeWhatsapp, filasDeDatos, ordenarComoEnLaConfiguracion } from "@/dominio/tienda";
import { escaparateDelComercio } from "@/datos/escaparate";
import { fotoDeSku, galeriaDeSku, promocionesVigentes } from "@/dominio/escaparate";
import { colorDelProducto } from "@/config/colores-de-producto";
import { definirAccionPublica } from "../definir-accion";
import { fotosDeProductos } from "../fotos-de-productos";
import { datosDeVenta, productosVendibles, vendedorDeTarjetas } from "../tarjetas-de-la-tienda";

const parecidosEnLaFicha = 4;
const codigoDeCategoria =z.string().regex(/^[a-z][a-z0-9_]*$/);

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
    const [categorias, ajustes, fotos, mercado] = await Promise.all([listarCategoriasDeCatalogo(db, new Date()), ajustesDelPanelDelComercio(db), fotosDeProductos(), productosVendibles(db)]);
    const fotoPorCategoria = new Map<string, string>();
    for (const producto of mercado.productos) {
      const foto = fotoDeSku(fotos, producto.sku);
      if (foto !== null && !fotoPorCategoria.has(producto.categoria)) fotoPorCategoria.set(producto.categoria, foto);
    }
    return {
      ok: true,
      datos: ordenarComoEnLaConfiguracion(categorias, ajustes.ordenDeCategorias).map((categoria) => ({
        ...categoria,
        icono: ajustes.iconosDeCategoria[categoria.nombre] ?? null,
        foto: fotoPorCategoria.get(categoria.codigo) ?? null,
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
    const [ajustes, fotos, vender] = await Promise.all([ajustesDelPanelDelComercio(db), fotosDeProductos(), vendedorDeTarjetas(db)]);
    const icono = ajustes.iconosDeCategoria[parte.categoria.nombre];
    const ultimo = parte.productos.at(-1);
    return {
      ok: true,
      datos: {
        categoria: { ...parte.categoria, icono: icono ?? null },
        total: parte.total,
        productos: parte.productos.map((producto) => vender(aTarjeta(producto, icono, fotos))),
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
    const [ajustes, fotos, mercado] = await Promise.all([ajustesDelPanelDelComercio(db), fotosDeProductos(), productosVendibles(db)]);
    const vendible = mercado.productos.find((candidato) => candidato.id === ficha.id);
    const venta = vendible === undefined ? {} : datosDeVenta(vendible, mercado.escaparate);
    const cobradoCentavos = precioDeOferta({ sku: ficha.sku, precioCentavos: ficha.precioCentavos }, mercado.escaparate.ofertas) ?? ficha.precioCentavos;
    const precio = venta.precio ?? formatearUsd(centavos(ficha.precioCentavos));
    const total = ficha.porSucursal.reduce((suma, sucursal) => suma + sucursal.disponible, 0);
    const fichas = new Map(ajustes.sucursales.map((s) => [s.codigo, s] as const));
    const color = typeof ficha.atributos.color === "string" && ficha.atributos.color.trim() !== "" ? ficha.atributos.color.trim() : null;
    const nombreDelProducto = new Map(mercado.productos.map((producto) => [producto.id, producto] as const));
    const conGrupo = mercado.productos.map((candidato) => ({ ...candidato, grupo: modeloDelNombre(candidato.nombre).toLowerCase() }));
    const actualConGrupo = conGrupo.find((candidato) => candidato.id === ficha.id);
    const relacionados = (actualConGrupo === undefined ? [] : productosParecidos(actualConGrupo, conGrupo, parecidosEnLaFicha))
      .map((candidato) => ({
        id: candidato.id,
        sku: candidato.sku,
        nombre: candidato.nombre,
        categoria: candidato.categoria,
        icono: ajustes.iconosDeCategoria[candidato.categoriaNombre] ?? null,
        foto: fotoDeSku(fotos, candidato.sku),
        precio: formatearUsd(centavos(candidato.precioCentavos)),
        disponibilidad: disponibilidadDeProducto({ total: candidato.total, enSucursal: null }),
        ...datosDeVenta(candidato, mercado.escaparate),
      }));
    return {
      ok: true,
      datos: {
        id: ficha.id,
        sku: ficha.sku,
        nombre: ficha.nombre,
        categoria: ficha.categoria,
        icono: ajustes.iconosDeCategoria[ficha.categoria.nombre] ?? null,
        foto: fotoDeSku(fotos, ficha.sku),
        galeria:
          ficha.fotos.length > 0
            ? ficha.fotos.map((foto) => ({ src: `/api/fotos/${foto.id}`, color: foto.color }))
            : galeriaDeSku(fotos, ficha.sku).map((src) => ({ src, color: null })),
        colores: ficha.colores.map((color) => ({ nombre: color.nombre, hex: color.hex })),
        especificaciones: ficha.especificaciones,
        descripcion: ficha.descripcion,
        cuotas: opcionesDeCuotas(cobradoCentavos, mercado.escaparate.credito?.cuotas ?? null, mercado.escaparate.credito?.desdeCentavos ?? null).map((opcion) => ({
          cantidad: opcion.cantidad,
          monto: formatearUsd(centavos(opcion.montoCentavos)),
          total: formatearUsd(centavos(opcion.montoCentavos * opcion.cantidad)),
        })),
        marca: venta.marca ?? null,
        etiquetas: venta.etiquetas ?? [],
        color,
        colorHex: colorDelProducto(color),
        precioAnterior: venta.precioAnterior ?? null,
        ahorro: venta.ahorro ?? null,
        cuota: venta.cuota ?? null,
        confianza: mercado.escaparate.beneficios.slice(0, 3),
        garantia: mercado.escaparate.garantia ?? null,
        versiones: versionesDelModelo(ficha.id, mercado.productos).map((version) => {
          const producto = nombreDelProducto.get(version.id);
          return {
            id: version.id,
            capacidad: version.capacidad,
            color: version.color,
            colorHex: colorDelProducto(version.color),
            precio: formatearUsd(centavos(producto === undefined ? version.precioCentavos : (precioDeOferta(producto, mercado.escaparate.ofertas) ?? version.precioCentavos))),
            disponible: version.disponible,
            actual: version.actual,
          };
        }),
        relacionados,
        precio,
        precioCentavos: cobradoCentavos,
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
    const [{ productos: listados, sucursales }, ajustes, escaparate, fotos, vendibles] = await Promise.all([
      leerProductosDelCarrito(db, ids, new Date()),
      ajustesDelPanelDelComercio(db),
      escaparateDelComercio(db),
      fotosDeProductos(),
      productosVendibles(db),
    ]);
    const vendiblePorId = new Map(vendibles.productos.map((vendible) => [vendible.id, vendible]));
    const productos = aplicarOfertasAlCarrito(listados, escaparate.ofertas);
    const evaluado = evaluarCarrito(entrada.lineas, productos, sucursales.map((s) => s.id));
    const dinero = (valor: number) => formatearUsd(centavos(valor));
    return {
      ok: true,
      datos: {
        lineas: evaluado.lineas.map((linea) => {
          const producto = productos.get(linea.productoId);
          const listado = listados.get(linea.productoId);
          const vendible = vendiblePorId.get(linea.productoId);
          const enOferta = producto !== undefined && listado !== undefined && producto.precioCentavos < listado.precioCentavos;
          return {
            productoId: linea.productoId,
            foto: producto?.sku === undefined ? null : fotoDeSku(fotos, producto.sku),
            marca: vendible?.marca ?? null,
            detalle: vendible === undefined ? null : (datosDeVenta(vendible, escaparate).detalle ?? null),
            precioAnterior: enOferta ? dinero(listado.precioCentavos) : null,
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
        ahorro: (() => {
          const centavosAhorrados = evaluado.lineas.reduce((suma, linea) => {
            const cobrado = productos.get(linea.productoId)?.precioCentavos;
            const lista = listados.get(linea.productoId)?.precioCentavos;
            return linea.estado === "ok" && cobrado !== undefined && lista !== undefined ? suma + (lista - cobrado) * linea.cantidad : suma;
          }, 0);
          return centavosAhorrados > 0 ? dinero(centavosAhorrados) : null;
        })(),
        cuotas:
          escaparate.credito !== undefined && evaluado.totalCentavos >= escaparate.credito.desdeCentavos
            ? { cantidad: escaparate.credito.cuotas, monto: dinero(Math.ceil(evaluado.totalCentavos / escaparate.credito.cuotas)) }
            : null,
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
    const [productos, ajustes, categorias, fotos, vender] = await Promise.all([
      listarDisponiblesHoy(db, 60, new Date()),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, new Date()),
      fotosDeProductos(),
      vendedorDeTarjetas(db),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    const elegidos = elegirDestacados(
      productos.map((producto) => ({ producto, categoria: producto.categoria, disponible: true })),
      destacadosEnElInicio,
    );
    return {
      ok: true,
      datos: elegidos.map(({ producto }) => vender(aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""], fotos))),
    };
  },
});

/** Tienda · Buscar productos por nombre, SKU o categoría, sin iniciar sesión */
export const buscarEnLaTienda = definirAccionPublica({
  entrada: z.object({ texto: z.string().trim().min(1).max(80) }),
  async ejecutar({ entrada, db }) {
    const [productos, ajustes, categorias, fotos, vender] = await Promise.all([
      buscarProductos(db, entrada.texto, resultadosMaximosDeBusqueda, new Date()),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, new Date()),
      fotosDeProductos(),
      vendedorDeTarjetas(db),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    return {
      ok: true,
      datos: {
        texto: entrada.texto,
        productos: productos.map((producto) => vender(aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""], fotos))),
      },
    };
  },
});

/** Tienda · Ver las colecciones de la portada (especiales y estantes) con sus primeros productos, sin iniciar sesión */
export const coleccionesDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const ahora = new Date();
    const [escaparate, ajustes, categorias, fotos, vender] = await Promise.all([
      escaparateDelComercio(db),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, ahora),
      fotosDeProductos(),
      vendedorDeTarjetas(db),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    const partes = await Promise.all(escaparate.colecciones.map((coleccion) => listarColeccion(db, coleccion.criterio, productosPorColeccion, ahora)));
    return {
      ok: true,
      datos: escaparate.colecciones.flatMap((coleccion, posicion) => {
        const parte = partes[posicion];
        if (parte === undefined || parte.productos.length === 0) return [];
        return [
          {
            codigo: coleccion.codigo,
            titulo: coleccion.titulo,
            pie: coleccion.pie ?? (parte.desdeCentavos === null ? null : `Desde ${formatearUsd(centavos(parte.desdeCentavos))}`),
            lugar: coleccion.lugar,
            total: parte.total,
            productos: parte.productos.map((producto) => vender(aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""], fotos))),
          },
        ];
      }),
    };
  },
});

/** Tienda · Ver todos los productos de una colección de la portada, sin iniciar sesión */
export const coleccionDeLaTienda = definirAccionPublica({
  entrada: z.object({ codigo: z.string().regex(/^[a-z][a-z0-9-]*$/) }),
  async ejecutar({ entrada, db }) {
    const ahora = new Date();
    const escaparate = await escaparateDelComercio(db);
    const coleccion = escaparate.colecciones.find((candidata) => candidata.codigo === entrada.codigo);
    if (coleccion === undefined) return { ok: false, error: "rechazado", detalle: "no_encontrado" };
    const [parte, ajustes, categorias, fotos, vender] = await Promise.all([
      listarColeccion(db, coleccion.criterio, resultadosMaximosDeBusqueda, ahora),
      ajustesDelPanelDelComercio(db),
      listarCategoriasDeCatalogo(db, ahora),
      fotosDeProductos(),
      vendedorDeTarjetas(db),
    ]);
    const nombreDe = new Map(categorias.map((categoria) => [categoria.codigo, categoria.nombre]));
    return {
      ok: true,
      datos: {
        titulo: coleccion.titulo,
        total: parte.total,
        productos: parte.productos.map((producto) => vender(aTarjeta(producto, ajustes.iconosDeCategoria[nombreDe.get(producto.categoria) ?? ""], fotos))),
      },
    };
  },
});

/** Tienda · Ver unos pocos productos de cada categoría para la portada, sin iniciar sesión */
export const vitrinasDeLaTienda = definirAccionPublica({
  entrada: z.object({}),
  async ejecutar({ db }) {
    const ahora = new Date();
    const [categorias, ajustes, fotos, vender] = await Promise.all([listarCategoriasDeCatalogo(db, ahora), ajustesDelPanelDelComercio(db), fotosDeProductos(), vendedorDeTarjetas(db)]);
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
            productos: parte.productos.map((producto) => vender(aTarjeta(producto, icono, fotos))),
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

/** Tienda · Ver todos los productos con etiquetas (nuevo, usado, crédito, oferta), filtrados y ordenados, sin iniciar sesión */
export const mercadoDeLaTienda = definirAccionPublica({
  entrada: z.object({ consulta: z.record(z.string(), z.union([z.string().max(80), z.array(z.string().max(80)).max(20)])) }),
  async ejecutar({ entrada, db }) {
    const ahora = new Date();
    const filtros = leerFiltrosDelMercado(entrada.consulta);
    const [escaparate, ajustes, leidos, fotos] = await Promise.all([
      escaparateDelComercio(db),
      ajustesDelPanelDelComercio(db),
      listarMercado(db, productosMaximosDelMercado, ahora),
      fotosDeProductos(),
    ]);
    const contexto = { credito: escaparate.credito, ofertas: escaparate.ofertas };
    const productos = leidos.map((producto) => ({
      ...producto,
      marca: marcaDelProducto(producto.nombre, producto.atributos, escaparate.marcas),
      capacidad: capacidadDelNombre(producto.nombre),
    }));
    const facetas = contarFacetas(productos, filtros, contexto);
    const aLista = (conteo: ReadonlyMap<string, number>, seleccion: readonly string[], nombres?: ReadonlyMap<string, string>) =>
      [...new Set([...conteo.keys(), ...seleccion])].map((valor) => ({ valor, nombre: nombres?.get(valor) ?? valor, cantidad: conteo.get(valor) ?? 0 }));
    const nombresDeCategoria = new Map(productos.map((producto) => [producto.categoria, producto.categoriaNombre]));
    const todasLasCategorias = new Map(productos.map((producto) => [producto.categoria, 0]));
    const todasLasMarcas = new Map(productos.map((producto) => [producto.marca, 0]));
    const todasLasCapacidades = new Map(productos.flatMap((producto) => (producto.capacidad === null ? [] : [[producto.capacidad, 0] as const])));
    const completar = (todas: ReadonlyMap<string, number>, conteo: ReadonlyMap<string, number>) => new Map([...todas.keys()].map((clave) => [clave, conteo.get(clave) ?? 0]));
    const cuotas = escaparate.credito?.cuotas ?? null;
    const elegidos = filtrarMercado(productos, filtros, contexto);
    return {
      ok: true,
      datos: {
        filtros,
        cuotas,
        total: productos.length,
        facetas: {
          categorias: aLista(completar(todasLasCategorias, facetas.categorias), filtros.categorias, nombresDeCategoria),
          marcas: aLista(completar(todasLasMarcas, facetas.marcas), filtros.marcas).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
          capacidades: aLista(completar(todasLasCapacidades, facetas.capacidades), filtros.capacidades).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { numeric: true })),
          nuevo: facetas.nuevo,
          usado: facetas.usado,
          credito: facetas.credito,
          oferta: facetas.oferta,
          hoy: facetas.hoy,
        },
        productos: elegidos.map((producto) => ({
          ...aTarjeta(producto, ajustes.iconosDeCategoria[producto.categoriaNombre], fotos),
          ...datosDeVenta(producto, escaparate),
        })),
      },
    };
  },
});
