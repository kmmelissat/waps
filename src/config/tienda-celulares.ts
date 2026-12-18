import { esquemaConfiguracionComercio } from "./esquema-comercio";
import { estadosDeEntrega, estadosDePedido } from "./estados";

export const configuracionTiendaCelulares = esquemaConfiguracionComercio.parse({
  nombre: "Tienda Ejemplo",
  moneda: "USD",
  localidad: "es-SV",
  zonaHoraria: "America/El_Salvador",
  marca: {
    nombreVisible: "waps",
    logoTexto: "waps",
    colorPrimario: "#5CBA90",
    textoSobrePrimario: "#1C1C1E",
    colorAcento: "#FCEFB6",
  },
  sucursales: [
    { codigo: "cascadas", nombre: "Las Cascadas" },
    { codigo: "tecla", nombre: "Santa Tecla" },
    { codigo: "ana", nombre: "Santa Ana" },
    { codigo: "miguel", nombre: "San Miguel" },
    { codigo: "ahuachapan", nombre: "Ahuachapán" },
  ],
  categorias: [
    {
      codigo: "equipos",
      nombre: "Celulares",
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
    ...[
      ["computadoras", "Computadoras"],
      ["tabletas", "Tabletas"],
      ["relojes", "Relojes"],
      ["consolas", "Consolas"],
    ].map(([codigo, nombre]) => ({
      codigo,
      nombre,
      rastreo: "por_unidad",
      identificador: { etiqueta: "Serie", validacion: "libre" },
      campos: [{ clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false }],
    })),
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
