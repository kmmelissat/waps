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
