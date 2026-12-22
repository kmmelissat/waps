import { z } from "zod";
import { colorDeFondoDeLaTienda, colorDeFondoDelPanel, colorDeTexto, contraste, contrasteMinimo } from "@/dominio/marca";
import { claveDeComparacion } from "@/dominio/carga-texto";
import { validarMaquina } from "@/dominio/maquina-estados";
import { condiciones, tiposDeRastreo } from "@/dominio/tipos";
import { esquemaAgente } from "./agente";
import { esquemaEscaparate } from "./escaparate";

const codigo = z.string().regex(/^[a-z][a-z0-9_]*$/, "Use minúsculas, números y guion bajo");

const esquemaMaquina = z
  .object({
    inicial: codigo,
    transiciones: z.record(codigo, z.array(codigo)),
  })
  .superRefine((maquina, contexto) => {
    for (const problema of validarMaquina(maquina)) {
      contexto.addIssue({ code: "custom", message: problema });
    }
  });

const esquemaCampo = z.object({
  clave: codigo,
  etiqueta: z.string().min(1),
  tipo: z.enum(["texto", "numero", "opcion", "fecha"]),
  obligatorio: z.boolean(),
  unico: z.boolean(),
  opciones: z.array(z.string().min(1)).min(1).optional(),
});

const esquemaCategoria = z
  .object({
    codigo,
    nombre: z.string().min(1),
    icono: z.enum(["celular", "laptop", "tableta", "reloj", "consola", "camara", "bocina", "accesorio"]).optional(),
    rastreo: z.enum(tiposDeRastreo),
    identificador: z
      .object({ etiqueta: z.string().min(1), validacion: z.enum(["imei", "libre"]) })
      .optional(),
    campos: z.array(esquemaCampo),
    grados: z.array(z.string().min(1)).default([]),
  })
  .superRefine((categoria, contexto) => {
    if (categoria.rastreo === "por_cantidad" && categoria.grados.length > 0) {
      contexto.addIssue({ code: "custom", message: `La categoría "${categoria.codigo}" se rastrea por cantidad y no lleva grados` });
    }
    if (!sinRepetidos(categoria.grados.map(claveDeComparacion))) {
      contexto.addIssue({ code: "custom", message: `La categoría "${categoria.codigo}" tiene grados repetidos` });
    }
    if (categoria.rastreo === "por_unidad" && categoria.identificador === undefined) {
      contexto.addIssue({
        code: "custom",
        message: `La categoría "${categoria.codigo}" se rastrea por unidad y necesita un identificador`,
      });
    }
    if (categoria.rastreo === "por_cantidad" && categoria.identificador !== undefined) {
      contexto.addIssue({
        code: "custom",
        message: `La categoría "${categoria.codigo}" se rastrea por cantidad y no lleva identificador`,
      });
    }
    for (const campo of categoria.campos) {
      if (campo.tipo === "opcion" && campo.opciones === undefined) {
        contexto.addIssue({
          code: "custom",
          message: `El campo "${campo.clave}" es de opciones y no las define`,
        });
      }
    }
  });

const colorHexadecimal = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use un color como #5CBA90");

const colorDeEnlaceNeutro = "#1A66F8";

export const esquemaMarca = z
  .object({
    nombreVisible: z.string().min(1),
    logoTexto: z.string().min(1),
    colorPrimario: colorHexadecimal,
    textoSobrePrimario: colorHexadecimal,
    colorAcento: colorHexadecimal,
    colorDeEnlace: colorHexadecimal.default(colorDeEnlaceNeutro),
  })
  .superRefine((marca, contexto) => {
    if (contraste(marca.colorDeEnlace, colorDeFondoDeLaTienda) < contrasteMinimo || contraste(marca.colorDeEnlace, colorDeFondoDelPanel) < contrasteMinimo) {
      contexto.addIssue({ code: "custom", message: "El color de enlace no llega a 4.5 de contraste sobre el fondo de la tienda y el del panel" });
    }
    if (contraste(marca.colorPrimario, marca.textoSobrePrimario) < contrasteMinimo) {
      contexto.addIssue({ code: "custom", message: "El texto sobre el color principal no llega a 4.5 de contraste" });
    }
    if (contraste(marca.colorAcento, colorDeTexto) < contrasteMinimo) {
      contexto.addIssue({ code: "custom", message: "El texto oscuro sobre el color de acento no llega a 4.5 de contraste" });
    }
  });

export const marcaNeutra = {
  nombreVisible: "Comercio",
  logoTexto: "comercio",
  colorPrimario: "#1C1C1E",
  textoSobrePrimario: "#FFFFFF",
  colorAcento: "#F4F4F2",
  colorDeEnlace: colorDeEnlaceNeutro,
} as const;

export const textosNeutrosDeLaTienda = {
  titulo: "Encuentra lo que buscas",
  subtitulo: "Productos con existencias reales por sucursal. Compra sin crear una cuenta.",
} as const;

export const esquemaTextosDeLaTienda = z
  .object({
    titulo: z.string().min(1),
    subtitulo: z.string().min(1),
    whatsapp: z
      .string()
      .regex(/^\d{8,15}$/, "Use solo dígitos con el código de país, por ejemplo 50377449291")
      .optional(),
  })
  .default({ ...textosNeutrosDeLaTienda });

export const esquemaPagos = z.object({ simulados: z.boolean() }).default({ simulados: false });

export const horasParaPagarPorDefecto = 48;

export const esquemaReservas = z
  .object({ horasParaPagar: z.number().int().positive() })
  .default({ horasParaPagar: horasParaPagarPorDefecto });

function sinRepetidos(valores: readonly string[]): boolean {
  return new Set(valores).size === valores.length;
}

export const clavesEstandarDeColumna = ["sku", "producto", "imei", "condicion", "grado", "sucursal", "cantidad", "costo", "precio"] as const;

export const cargaPorDefecto = {
  umbralDeCantidadAlta: 1000,
  maximoDeFilas: 5000,
  maximoDeBytes: 10 * 1024 * 1024,
  columnas: {},
  condiciones: {},
} as const;

export const esquemaCarga = z
  .object({
    umbralDeCantidadAlta: z.number().int().positive().default(cargaPorDefecto.umbralDeCantidadAlta),
    maximoDeFilas: z.number().int().positive().default(cargaPorDefecto.maximoDeFilas),
    maximoDeBytes: z.number().int().positive().default(cargaPorDefecto.maximoDeBytes),
    columnas: z.record(z.string().min(1), z.array(z.string().min(1))).default({}),
    condiciones: z
      .record(z.string().min(1), z.object({ condicion: z.enum(condiciones), grado: z.string().min(1).optional() }))
      .default({}),
  })
  .default({ ...cargaPorDefecto });

export const esquemaConfiguracionComercio = z
  .object({
    nombre: z.string().min(1),
    moneda: z.literal("USD"),
    localidad: z.string().min(1),
    zonaHoraria: z.string().min(1),
    marca: esquemaMarca,
    tienda: esquemaTextosDeLaTienda,
    escaparate: esquemaEscaparate,
    pagos: esquemaPagos,
    sucursales: z
      .array(
        z.object({
          codigo,
          nombre: z.string().min(1),
          direccion: z.string().min(1).optional(),
          horario: z.string().min(1).optional(),
          variantes: z.array(z.string().min(1)).default([]),
        }),
      )
      .min(1),
    carga: esquemaCarga,
    agente: esquemaAgente,
    contactos: z.array(z.object({ etiqueta: z.string().min(1), telefono: z.string().min(1) })).default([]),
    categorias: z.array(esquemaCategoria).min(1),
    estadosDePedido: esquemaMaquina,
    estadosDeEntrega: esquemaMaquina,
    reservas: esquemaReservas,
    reorden: z.object({
      diasEntregaProveedorPorDefecto: z.number().int().positive(),
      reservaPorDefecto: z.number().int().nonnegative(),
      diasDeVentana: z.number().int().min(1).max(365).default(28),
      diasDeCobertura: z.number().int().min(0).max(365).default(14),
    }),
  })
  .superRefine((configuracion, contexto) => {
    if (!sinRepetidos(configuracion.sucursales.map((sucursal) => sucursal.codigo))) {
      contexto.addIssue({ code: "custom", message: "Hay sucursales con código repetido" });
    }
    if (!sinRepetidos(configuracion.categorias.map((categoria) => categoria.codigo))) {
      contexto.addIssue({ code: "custom", message: "Hay categorías con código repetido" });
    }
    const sucursalDeLaClave = new Map<string, string>();
    for (const sucursal of configuracion.sucursales) {
      for (const texto of [sucursal.nombre, ...sucursal.variantes]) {
        const clave = claveDeComparacion(texto);
        const otra = sucursalDeLaClave.get(clave);
        if (otra !== undefined && otra !== sucursal.codigo) {
          contexto.addIssue({ code: "custom", message: `«${texto}» apunta a las sucursales "${otra}" y "${sucursal.codigo}"` });
        }
        sucursalDeLaClave.set(clave, sucursal.codigo);
      }
    }
    const grados = configuracion.categorias.flatMap((categoria) => categoria.grados.map(claveDeComparacion));
    for (const [texto, lectura] of Object.entries(configuracion.carga.condiciones)) {
      if (lectura.grado !== undefined && !grados.includes(claveDeComparacion(lectura.grado))) {
        contexto.addIssue({ code: "custom", message: `La condición «${texto}» apunta al grado «${lectura.grado}», que ninguna categoría tiene` });
      }
    }
    const clavesDeCampos = configuracion.categorias.flatMap((categoria) => categoria.campos.map((campo) => campo.clave));
    for (const clave of Object.keys(configuracion.carga.columnas)) {
      if (!(clavesEstandarDeColumna as readonly string[]).includes(clave) && !clavesDeCampos.includes(clave)) {
        contexto.addIssue({ code: "custom", message: `La columna "${clave}" de la carga no existe: use una de ${clavesEstandarDeColumna.join(", ")} o la clave de un campo` });
      }
    }
    for (const categoria of configuracion.categorias) {
      if (!sinRepetidos(categoria.campos.map((campo) => campo.clave))) {
        contexto.addIssue({
          code: "custom",
          message: `La categoría "${categoria.codigo}" tiene campos repetidos`,
        });
      }
    }
  });

export type ConfiguracionComercio = z.infer<typeof esquemaConfiguracionComercio>;
