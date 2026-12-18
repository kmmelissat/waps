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
  },
  contactos: [],
  sucursales: [
    { codigo: "puerto", nombre: "Puerto" },
    { codigo: "lomas", nombre: "Lomas" },
  ],
});
