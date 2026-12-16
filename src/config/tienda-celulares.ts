import { esquemaConfiguracionComercio } from "./esquema-comercio";
import { estadosDeEntrega, estadosDePedido } from "./estados";

export const configuracionTiendaCelulares = esquemaConfiguracionComercio.parse({
  nombre: "Tienda Ejemplo",
  moneda: "USD",
  localidad: "es-SV",
  zonaHoraria: "America/El_Salvador",
  sucursales: [
    { codigo: "centro", nombre: "Sucursal Centro" },
    { codigo: "norte", nombre: "Sucursal Norte" },
  ],
  categorias: [
    {
      codigo: "equipos",
      nombre: "Equipos",
      rastreo: "por_unidad",
      identificador: { etiqueta: "IMEI", validacion: "imei" },
      campos: [
        { clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false },
        {
          clave: "almacenamiento",
          etiqueta: "Almacenamiento",
          tipo: "opcion",
          obligatorio: true,
          unico: false,
          opciones: ["64 GB", "128 GB", "256 GB"],
        },
        { clave: "color", etiqueta: "Color", tipo: "texto", obligatorio: true, unico: false },
      ],
    },
    {
      codigo: "accesorios",
      nombre: "Accesorios",
      rastreo: "por_cantidad",
      campos: [
        { clave: "compatibilidad", etiqueta: "Compatibilidad", tipo: "texto", obligatorio: false, unico: false },
      ],
    },
  ],
  estadosDePedido,
  estadosDeEntrega,
  reservas: { horasParaPagar: 48 },
  reorden: { diasEntregaProveedorPorDefecto: 7, reservaPorDefecto: 2 },
});
