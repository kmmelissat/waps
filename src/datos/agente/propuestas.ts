import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { estadoDePropuestaAbierta, estadoDePropuestaVencida } from "@/config/estados";
import type { Propuesta } from "@/dominio/agente/propuestas";
import { puedeVerPropuestas } from "@/dominio/permisos";
import type { Rol } from "@/dominio/tipos";
import type { Ejecutor } from "../cliente";
import { propuestaAgente, type tiposDePropuesta } from "../esquema";
import { rechazo, type Rechazo } from "../inventario/resultado";
import { cambiarEstadoDePropuesta } from "./cambiar-estado";

export type TipoDePropuesta = (typeof tiposDePropuesta)[number];

export interface NuevaPropuesta {
  readonly tipo: TipoDePropuesta;
  readonly clave: string;
  readonly datos: unknown;
  readonly explicacion: string;
  readonly productoId: string | null;
  readonly sucursalOrigenId: string | null;
  readonly sucursalDestinoId: string | null;
}

/** Agente · Convertir una propuesta calculada por el código en lo que se guarda, con su clave de repetición */
export function aNuevaPropuesta(propuesta: Propuesta, explicacion: string): NuevaPropuesta {
  switch (propuesta.tipo) {
    case "compra":
      return {
        tipo: "compra",
        clave: `compra:${propuesta.productoId}:${propuesta.sucursalId}`,
        datos: propuesta,
        explicacion,
        productoId: propuesta.productoId,
        sucursalOrigenId: null,
        sucursalDestinoId: propuesta.sucursalId,
      };
    case "traslado":
      return {
        tipo: "traslado",
        clave: `traslado:${propuesta.productoId}:${propuesta.origenId}:${propuesta.destinoId}`,
        datos: propuesta,
        explicacion,
        productoId: propuesta.productoId,
        sucursalOrigenId: propuesta.origenId,
        sucursalDestinoId: propuesta.destinoId,
      };
    case "aviso":
      switch (propuesta.motivo) {
        case "faltan_datos":
          return { tipo: "aviso", clave: "aviso:faltan_datos", datos: propuesta, explicacion, productoId: null, sucursalOrigenId: null, sucursalDestinoId: null };
        case "presupuesto":
          return {
            tipo: "aviso",
            clave: `aviso:${propuesta.motivo}:${propuesta.productoId}:${propuesta.sucursalId}`,
            datos: propuesta,
            explicacion,
            productoId: propuesta.productoId,
            sucursalOrigenId: null,
            sucursalDestinoId: propuesta.sucursalId,
          };
        case "inventario_no_cuadra":
          return {
            tipo: "aviso",
            clave: `aviso:inventario_no_cuadra:${propuesta.productoId}`,
            datos: propuesta,
            explicacion,
            productoId: propuesta.productoId,
            sucursalOrigenId: null,
            sucursalDestinoId: null,
          };
        case "pedido_atrasado":
          return {
            tipo: "aviso",
            clave: `aviso:pedido_atrasado:${propuesta.pedidoId}:${propuesta.clase}`,
            datos: propuesta,
            explicacion,
            productoId: null,
            sucursalOrigenId: null,
            sucursalDestinoId: propuesta.sucursalId,
          };
      }
  }
}

export interface GuardadoDePropuestas {
  readonly guardadas: number;
  readonly repetidas: number;
}

/** Agente · Guardar las propuestas de una corrida sin repetir las que ya están abiertas */
export async function guardarPropuestas(
  ejecutor: Ejecutor,
  datos: { readonly corridaId: string; readonly agenteId: string; readonly venceEn: Date; readonly propuestas: readonly NuevaPropuesta[] },
): Promise<GuardadoDePropuestas> {
  let guardadas = 0;
  for (const propuesta of datos.propuestas) {
    const insertadas = await ejecutor
      .insert(propuestaAgente)
      .values({
        corridaId: datos.corridaId,
        tipo: propuesta.tipo,
        clave: propuesta.clave,
        datos: propuesta.datos,
        explicacion: propuesta.explicacion,
        productoId: propuesta.productoId,
        sucursalOrigenId: propuesta.sucursalOrigenId,
        sucursalDestinoId: propuesta.sucursalDestinoId,
        propuestaPorId: datos.agenteId,
        venceEn: datos.venceEn,
      })
      .onConflictDoNothing({ target: propuestaAgente.clave, where: sql`${propuestaAgente.estado} = 'propuesta'` })
      .returning({ id: propuestaAgente.id });
    guardadas += insertadas.length;
  }
  return { guardadas, repetidas: datos.propuestas.length - guardadas };
}

/** Agente · Vencer las propuestas abiertas cuyo plazo pasó */
export async function vencerPropuestas(ejecutor: Ejecutor, ahora: Date): Promise<number> {
  const vencidas = await ejecutor
    .select({ id: propuestaAgente.id })
    .from(propuestaAgente)
    .where(and(eq(propuestaAgente.estado, estadoDePropuestaAbierta), lte(propuestaAgente.venceEn, ahora)));
  let cuantas = 0;
  for (const { id } of vencidas) {
    const resultado = await cambiarEstadoDePropuesta(ejecutor, {
      id,
      a: estadoDePropuestaVencida,
      usuarioId: null,
      soloSiEstaEn: estadoDePropuestaAbierta,
    });
    cuantas += resultado.ok ? 1 : 0;
  }
  return cuantas;
}

export interface FilaDePropuesta {
  readonly id: string;
  readonly tipo: string;
  readonly estado: string;
  readonly datos: unknown;
  readonly explicacion: string;
  readonly venceEn: Date;
  readonly creadoEn: Date;
  readonly decididaPorId: string | null;
  readonly decididaEn: Date | null;
  readonly resultado: unknown;
  readonly motivoDeFallo: string | null;
}

/** Agente · Ver las propuestas, solo para el dueño */
export async function listarPropuestas(
  ejecutor: Ejecutor,
  consulta: { readonly persona: { readonly rol: Rol }; readonly estados?: readonly string[]; readonly limite?: number },
): Promise<{ readonly ok: true; readonly propuestas: FilaDePropuesta[] } | Rechazo> {
  if (!puedeVerPropuestas(consulta.persona.rol)) {
    return rechazo("sin_permiso");
  }
  const filtro = consulta.estados === undefined || consulta.estados.length === 0 ? undefined : inArray(propuestaAgente.estado, [...consulta.estados]);
  const propuestas = await ejecutor
    .select({
      id: propuestaAgente.id,
      tipo: propuestaAgente.tipo,
      estado: propuestaAgente.estado,
      datos: propuestaAgente.datos,
      explicacion: propuestaAgente.explicacion,
      venceEn: propuestaAgente.venceEn,
      creadoEn: propuestaAgente.creadoEn,
      decididaPorId: propuestaAgente.decididaPorId,
      decididaEn: propuestaAgente.decididaEn,
      resultado: propuestaAgente.resultado,
      motivoDeFallo: propuestaAgente.motivoDeFallo,
    })
    .from(propuestaAgente)
    .where(filtro)
    .orderBy(desc(propuestaAgente.creadoEn), propuestaAgente.id)
    .limit(consulta.limite ?? 200);
  return { ok: true, propuestas };
}
