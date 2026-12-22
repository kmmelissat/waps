import { esquemaConfiguracionComercio } from "./esquema-comercio";
import { configuracionTiendaCelulares } from "./tienda-celulares";

export const configuracionComercioFicticio = esquemaConfiguracionComercio.parse({
  ...configuracionTiendaCelulares,
  nombre: "Casa Boreal",
  marca: {
    nombreVisible: "Casa Boreal",
    logoTexto: "boreal",
    colorPrimario: "#243B6B",
    textoSobrePrimario: "#FFFFFF",
    colorAcento: "#DCE8FF",
    colorDeEnlace: "#243B6B",
  },
  tienda: {
    titulo: "Casa para toda la temporada.",
    subtitulo: "Existencias del día en cada local, y tu pedido reservado al instante.",
  },
  escaparate: {
    anuncio: "Entrega sin costo en pedidos de temporada",
    promociones: [{ etiqueta: "Temporada", titulo: "Casa para estrenar", texto: "Ofertas de ficción hasta fin de año.", vigenciaHasta: "2027-01-15" }],
    beneficios: [
      { titulo: "Garantía de la casa", texto: "Seis meses en todo lo que vendemos." },
      { titulo: "Pago en tres cuotas", texto: "Sin recargo, con la tarjeta de tu preferencia." },
    ],
    garantia: { titulo: "Garantía", texto: "Seis meses de garantía de la casa.", puntos: ["Aplica con tu comprobante."] },
    pagos: { titulo: "Formas de pago", formas: [{ titulo: "Tarjeta", texto: "Hasta tres cuotas." }, { titulo: "Contado", texto: "Efectivo o transferencia." }] },
    redes: [],
    credito: { desdeCentavos: 30_000, cuotas: 3 },
  },
  reorden: { diasEntregaProveedorPorDefecto: 10, reservaPorDefecto: 1, diasDeVentana: 21, diasDeCobertura: 30 },
  contactos: [],
  sucursales: [
    { codigo: "puerto", nombre: "Puerto", variantes: ["Bodega Puerto"] },
    { codigo: "lomas", nombre: "Lomas" },
  ],
  carga: {
    columnas: {
      sku: ["Referencia"],
      producto: ["Artículo"],
      sucursal: ["Local"],
      cantidad: ["Unidades"],
      costo: ["Costo de compra"],
      precio: ["Precio de lista"],
    },
  },
});
