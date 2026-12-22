import { and, eq, inArray, sql } from "drizzle-orm";
import type { ClaseDeAtraso } from "@/dominio/agente/propuestas";
import type { Ejecutor } from "../cliente";
import { entrega, pedido, sucursal, transicionDeEstado } from "../esquema";
import type { AlcanceDePedidos } from "../pedidos/consultas";

export interface UmbralesDeAtraso {
  readonly horasParaPagar: number;
  readonly horasDeAvisoAntesDeVencer: number;
  readonly horasPagadoSinPreparar: number;
  readonly horasEntregaSinAsignar: number;
}

export interface PedidoAtrasadoLeido {
  readonly pedidoId: string;
  readonly codigo: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly clase: ClaseDeAtraso;
  readonly horas: number;
}

const msPorHora = 3_600_000;

function horasEntre(desde: Date, hasta: Date): number {
  return Math.max(0, Math.floor((hasta.getTime() - desde.getTime()) / msPorHora));
}

/** Agente · Ver pedidos y entregas atrasados según los umbrales recibidos */
export async function consultarPedidosAtrasados(
  ejecutor: Ejecutor,
  consulta: { readonly alcance: AlcanceDePedidos; readonly ahora: Date; readonly umbrales: UmbralesDeAtraso },
): Promise<PedidoAtrasadoLeido[]> {
  if (consulta.alcance !== "todas" && consulta.alcance.length === 0) {
    return [];
  }
  const dentro = consulta.alcance === "todas" ? undefined : inArray(pedido.sucursalId, [...consulta.alcance]);
  const { ahora, umbrales } = consulta;
  const resultado: PedidoAtrasadoLeido[] = [];

  const sinPagar = await ejecutor
    .select({ pedidoId: pedido.id, codigo: pedido.codigo, sucursalId: pedido.sucursalId, sucursal: sucursal.nombre, desde: pedido.creadoEn })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(and(eq(pedido.estado, "reservado"), dentro));
  for (const fila of sinPagar) {
    const horas = horasEntre(fila.desde, ahora);
    if (horas >= umbrales.horasParaPagar - umbrales.horasDeAvisoAntesDeVencer) {
      resultado.push({ pedidoId: fila.pedidoId, codigo: fila.codigo, sucursalId: fila.sucursalId, sucursal: fila.sucursal, clase: "sin_pagar_por_vencer", horas });
    }
  }

  const pagados = await ejecutor
    .select({
      pedidoId: pedido.id,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: sucursal.nombre,
      desde: sql<Date>`coalesce((select max(${transicionDeEstado.creadoEn}) from ${transicionDeEstado} where ${transicionDeEstado.entidad} = 'pedido' and ${transicionDeEstado.entidadId} = ${pedido.id} and ${transicionDeEstado.a} = 'pagado'), ${pedido.creadoEn})`.mapWith((valor: string | Date) => new Date(valor)),
    })
    .from(pedido)
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(and(eq(pedido.estado, "pagado"), dentro));
  for (const fila of pagados) {
    const horas = horasEntre(fila.desde, ahora);
    if (horas >= umbrales.horasPagadoSinPreparar) {
      resultado.push({ pedidoId: fila.pedidoId, codigo: fila.codigo, sucursalId: fila.sucursalId, sucursal: fila.sucursal, clase: "pagado_sin_preparar", horas });
    }
  }

  const entregas = await ejecutor
    .select({
      pedidoId: pedido.id,
      codigo: pedido.codigo,
      sucursalId: pedido.sucursalId,
      sucursal: sucursal.nombre,
      estado: entrega.estado,
      creada: entrega.creadoEn,
      cambiada: entrega.actualizadoEn,
    })
    .from(entrega)
    .innerJoin(pedido, eq(pedido.id, entrega.pedidoId))
    .innerJoin(sucursal, eq(sucursal.id, pedido.sucursalId))
    .where(and(inArray(entrega.estado, ["pendiente", "fallida"]), dentro));
  for (const fila of entregas) {
    if (fila.estado === "pendiente") {
      const horas = horasEntre(fila.creada, ahora);
      if (horas >= umbrales.horasEntregaSinAsignar) {
        resultado.push({ pedidoId: fila.pedidoId, codigo: fila.codigo, sucursalId: fila.sucursalId, sucursal: fila.sucursal, clase: "entrega_sin_asignar", horas });
      }
    } else {
      resultado.push({ pedidoId: fila.pedidoId, codigo: fila.codigo, sucursalId: fila.sucursalId, sucursal: fila.sucursal, clase: "entrega_fallida", horas: horasEntre(fila.cambiada, ahora) });
    }
  }
  return resultado.sort((a, b) => b.horas - a.horas || a.pedidoId.localeCompare(b.pedidoId));
}
