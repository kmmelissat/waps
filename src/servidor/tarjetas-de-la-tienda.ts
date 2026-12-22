import { productosMaximosDelMercado } from "@/config/tienda";
import { escaparateDelComercio } from "@/datos/escaparate";
import { listarMercado } from "@/datos/inventario/catalogo";
import { centavos, formatearUsd } from "@/dominio/dinero";
import { capacidadDelNombre, etiquetasDeProducto, marcaDelProducto, precioDeOferta, type ProductoDelMercado } from "@/dominio/mercado";
import { detalleDelProducto } from "@/dominio/versiones";

type Ejecutor = Parameters<typeof listarMercado>[0];
type Leido = Awaited<ReturnType<typeof listarMercado>>[number];
type Escaparate = Awaited<ReturnType<typeof escaparateDelComercio>>;

export type ProductoVendible = Leido & ProductoDelMercado;

export interface DatosDeVenta {
  readonly marca?: string;
  readonly etiquetas?: readonly string[];
  readonly detalle?: string;
  readonly precio?: string;
  readonly precioAnterior?: string;
  readonly ahorro?: string;
  readonly cuota?: string;
}

/** Tienda · Marca, estado, oferta y cuotas de un producto, calculados igual en todas las pantallas */
export function datosDeVenta(producto: ProductoVendible, escaparate: Pick<Escaparate, "credito" | "ofertas">): DatosDeVenta {
  const oferta = precioDeOferta(producto, escaparate.ofertas);
  const precio = oferta ?? producto.precioCentavos;
  const detalle = detalleDelProducto(producto.nombre, producto.atributos);
  const credito = escaparate.credito;
  return {
    marca: producto.marca,
    etiquetas: etiquetasDeProducto(producto, { credito, ofertas: escaparate.ofertas }),
    ...(detalle === null ? {} : { detalle }),
    ...(oferta === null
      ? {}
      : { precio: formatearUsd(centavos(oferta)), precioAnterior: formatearUsd(centavos(producto.precioCentavos)), ahorro: formatearUsd(centavos(producto.precioCentavos - oferta)) }),
    ...(credito === undefined || precio < credito.desdeCentavos ? {} : { cuota: `${credito.cuotas} cuotas de ${formatearUsd(centavos(Math.ceil(precio / credito.cuotas)))}` }),
  };
}

/** Tienda · Leer todos los productos del mercado con su marca y capacidad, junto al escaparate que los acompaña */
export async function productosVendibles(db: Ejecutor): Promise<{ readonly escaparate: Escaparate; readonly productos: readonly ProductoVendible[] }> {
  const [escaparate, leidos] = await Promise.all([escaparateDelComercio(db), listarMercado(db, productosMaximosDelMercado, new Date())]);
  return {
    escaparate,
    productos: leidos.map((producto) => ({
      ...producto,
      marca: marcaDelProducto(producto.nombre, producto.atributos, escaparate.marcas),
      capacidad: capacidadDelNombre(producto.nombre),
    })),
  };
}

/** Tienda · Completar tarjetas de producto con marca, detalle, oferta y cuotas; las que no se reconocen quedan igual */
export async function vendedorDeTarjetas(db: Ejecutor): Promise<<T extends { readonly id: string }>(tarjeta: T) => T & DatosDeVenta> {
  const { escaparate, productos } = await productosVendibles(db);
  const porId = new Map(productos.map((producto) => [producto.id, producto]));
  return <T extends { readonly id: string }>(tarjeta: T) => {
    const producto = porId.get(tarjeta.id);
    return producto === undefined ? tarjeta : { ...tarjeta, ...datosDeVenta(producto, escaparate) };
  };
}
