import { z } from "zod";

const texto = z.string().min(1);
const entero = z.number().int().nonnegative();
const positivo = z.number().int().positive();

export const datosFaltantes = ["historial_de_ventas", "regla_de_reorden", "proveedor", "costo"] as const;
export type DatoFaltante = (typeof datosFaltantes)[number];

export const clasesDeAtraso = ["sin_pagar_por_vencer", "pagado_sin_preparar", "entrega_sin_asignar", "entrega_fallida"] as const;
export type ClaseDeAtraso = (typeof clasesDeAtraso)[number];

const enSucursal = { productoId: texto, producto: texto, sucursalId: texto, sucursal: texto };

const esquemaCompra = z.strictObject({
  tipo: z.literal("compra"),
  ...enSucursal,
  cantidad: positivo,
  proveedorId: texto,
  proveedor: texto,
  costoUnitario: entero,
  costoTotal: entero,
  disponible: entero,
  enCamino: entero,
  puntoDeReorden: entero,
  diasQueAlcanza: z.number().nonnegative().nullable(),
});

const esquemaTraslado = z.strictObject({
  tipo: z.literal("traslado"),
  productoId: texto,
  producto: texto,
  origenId: texto,
  origen: texto,
  destinoId: texto,
  destino: texto,
  cantidad: positivo,
  disponibleOrigen: entero,
  puntoDeReordenOrigen: entero,
  disponibleDestino: entero,
  puntoDeReordenDestino: entero,
});

const aviso = z.literal("aviso");

const esquemaAviso = z.discriminatedUnion("motivo", [
  z.strictObject({
    tipo: aviso,
    motivo: z.literal("faltan_datos"),
    items: z.array(z.strictObject({ ...enSucursal, faltan: z.array(z.enum(datosFaltantes)).min(1) })).min(1),
  }),
  z.strictObject({ tipo: aviso, motivo: z.literal("presupuesto"), ...enSucursal, disponible: entero }),
  z.strictObject({ tipo: aviso, motivo: z.literal("inventario_no_cuadra"), productoId: texto, producto: texto }),
  z.strictObject({
    tipo: aviso,
    motivo: z.literal("pedido_atrasado"),
    pedidoId: texto,
    codigo: texto,
    sucursalId: texto,
    sucursal: texto,
    clase: z.enum(clasesDeAtraso),
    horas: entero,
  }),
]);

export const esquemaPropuesta = z.union([esquemaCompra, esquemaTraslado, esquemaAviso]);

export type Propuesta = z.infer<typeof esquemaPropuesta>;
