import { z } from "zod";
import { validarMaquina } from "@/dominio/maquina-estados";
import { tiposDeRastreo } from "@/dominio/tipos";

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
    rastreo: z.enum(tiposDeRastreo),
    identificador: z
      .object({ etiqueta: z.string().min(1), validacion: z.enum(["imei", "libre"]) })
      .optional(),
    campos: z.array(esquemaCampo),
  })
  .superRefine((categoria, contexto) => {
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

export const horasParaPagarPorDefecto = 48;

export const esquemaReservas = z
  .object({ horasParaPagar: z.number().int().positive() })
  .default({ horasParaPagar: horasParaPagarPorDefecto });

function sinRepetidos(valores: readonly string[]): boolean {
  return new Set(valores).size === valores.length;
}

export const esquemaConfiguracionComercio = z
  .object({
    nombre: z.string().min(1),
    moneda: z.literal("USD"),
    localidad: z.string().min(1),
    zonaHoraria: z.string().min(1),
    sucursales: z.array(z.object({ codigo, nombre: z.string().min(1) })).min(1),
    categorias: z.array(esquemaCategoria).min(1),
    estadosDePedido: esquemaMaquina,
    estadosDeEntrega: esquemaMaquina,
    reservas: esquemaReservas,
    reorden: z.object({
      diasEntregaProveedorPorDefecto: z.number().int().positive(),
      reservaPorDefecto: z.number().int().nonnegative(),
    }),
  })
  .superRefine((configuracion, contexto) => {
    if (!sinRepetidos(configuracion.sucursales.map((sucursal) => sucursal.codigo))) {
      contexto.addIssue({ code: "custom", message: "Hay sucursales con código repetido" });
    }
    if (!sinRepetidos(configuracion.categorias.map((categoria) => categoria.codigo))) {
      contexto.addIssue({ code: "custom", message: "Hay categorías con código repetido" });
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
