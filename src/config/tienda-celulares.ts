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
    colorDeEnlace: "#1A66F8",
  },
  tienda: {
    titulo: "Tu próximo celular, sin vueltas.",
    subtitulo: "Mira lo que hay hoy en cada sucursal y compra sin crear una cuenta.",
    whatsapp: "50377449291",
  },
  pagos: { simulados: true },
  sucursales: [
    { codigo: "cascadas", nombre: "Las Cascadas", direccion: "Antiguo Cuscatlán · Casa matriz", horario: "Lun a sáb 10 a 7 · Dom 10 a 5" },
    { codigo: "tecla", nombre: "Santa Tecla", direccion: "Las Ramblas, local 104C", horario: "Mar a sáb 10 a 7 · Dom 10 a 5", variantes: ["Las Ramblas Santa Tecla", "Ramblas Santa Tecla"] },
    { codigo: "ana", nombre: "Santa Ana", direccion: "Las Ramblas", horario: "Mar a sáb 9 a 6 · Dom 10 a 5", variantes: ["Las Ramblas Santa Ana", "Ramblas Santa Ana"] },
    { codigo: "miguel", nombre: "San Miguel", direccion: "Av. Roosevelt #307", horario: "Lun a sáb 10 a 7 · Dom 10 a 5" },
    { codigo: "ahuachapan", nombre: "Ahuachapán", direccion: "Kiosco en Prestaditos", horario: "Lun a vie 8 a 5 · Sáb 8 a 12" },
  ],
  contactos: [
    { etiqueta: "Ventas", telefono: "7744-9291" },
    { etiqueta: "CrediWaps", telefono: "6069-6140" },
    { etiqueta: "Corporativo y mayoreo", telefono: "7956-1595" },
  ],
  categorias: [
    {
      codigo: "equipos",
      nombre: "Celulares",
      icono: "celular",
      rastreo: "por_unidad",
      identificador: { etiqueta: "IMEI", validacion: "imei" },
      grados: ["Like New", "Bueno", "Aceptable"],
      campos: [
        { clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false },
        {
          clave: "almacenamiento",
          etiqueta: "Almacenamiento",
          tipo: "opcion",
          obligatorio: true,
          unico: false,
          opciones: ["64 GB", "128 GB", "256 GB", "512 GB", "1 TB"],
        },
        { clave: "color", etiqueta: "Color", tipo: "texto", obligatorio: true, unico: false },
      ],
    },
    ...[
      ["computadoras", "MacBook y portátiles", "laptop"],
      ["tabletas", "iPad y tabletas", "tableta"],
      ["relojes", "Apple Watch y relojes", "reloj"],
      ["consolas", "Consolas", "consola"],
      ["drones", "DJI", "camara"],
    ].map(([codigo, nombre, icono]) => ({
      codigo,
      nombre,
      icono,
      rastreo: "por_unidad",
      identificador: { etiqueta: "Serie", validacion: "libre" },
      campos: [{ clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false }],
    })),
    {
      codigo: "audio",
      nombre: "JBL y audio",
      icono: "bocina",
      rastreo: "por_cantidad",
      campos: [{ clave: "compatibilidad", etiqueta: "Tipo", tipo: "texto", obligatorio: false, unico: false }],
    },
    {
      codigo: "accesorios",
      nombre: "Accesorios",
      icono: "accesorio",
      rastreo: "por_cantidad",
      campos: [
        { clave: "compatibilidad", etiqueta: "Compatibilidad", tipo: "texto", obligatorio: false, unico: false },
      ],
    },
  ],
  carga: {
    columnas: {
      sku: ["Cod", "Código"],
      producto: ["Modelo", "Descripción"],
      condicion: ["Estado"],
      sucursal: ["Suc", "Tienda"],
      cantidad: ["Cant", "Existencia"],
      costo: ["P. costo", "Costo unitario"],
      precio: ["P. venta"],
    },
  },
  estadosDePedido,
  estadosDeEntrega,
  reservas: { horasParaPagar: 48 },
  reorden: { diasEntregaProveedorPorDefecto: 7, reservaPorDefecto: 2, diasDeVentana: 28, diasDeCobertura: 14 },
});
