import { eq } from "drizzle-orm";
import { randomBytes, randomInt } from "node:crypto";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { precioCobrado } from "@/dominio/carrito";
import { cantidadPositiva } from "@/dominio/dinero";
import { limpiarReferencia } from "@/dominio/entregas";
import { codigoDePedido } from "@/dominio/pedidos";
import type { CantidadPositiva } from "@/dominio/tipos";
import type { Ejecutor, Transaccion } from "../cliente";
import { categoria, entrega, pedido, pedidoLinea, producto, transicionDeEstado, unidad } from "../esquema";
import { reservarPorCantidad, reservarUnidad } from "../inventario/reservas";
import { rechazo, type MotivoDeRechazo, type Rechazo } from "../inventario/resultado";
import { vencerPedidosSegunPlazoDelComercio } from "./vencer-sin-pagar";

export type LineaSolicitada =
  | { readonly tipo: "cantidad"; readonly productoId: string; readonly cantidad: CantidadPositiva }
  | { readonly tipo: "unidad"; readonly unidadId: string };

export interface EntregaDePedido {
  readonly direccion: string;
  readonly referencia?: string | null;
  readonly token: string;
}

export interface DatosDePedido {
  readonly sucursalId: string;
  readonly clienteNombre: string;
  readonly clienteTelefono?: string;
  readonly creadoPorId: string | null;
  readonly lineas: readonly LineaSolicitada[];
  readonly ahora: Date;
  readonly claveDeCreacion?: string;
  readonly tokenDeSeguimiento?: string;
  readonly entrega?: EntregaDePedido;
  readonly preciosDeOferta?: ReadonlyMap<string, number>;
}

interface LineaResuelta {
  readonly clave: string;
  readonly productoId: string;
  readonly unidadId: string | null;
  readonly cantidad: CantidadPositiva;
  readonly precioCentavos: number;
  readonly costoCentavos: number;
}

class PedidoRechazado extends Error {
  constructor(readonly rechazo: Rechazo) {
    super(rechazo.motivo);
  }
}

function rechazar(motivo: MotivoDeRechazo): never {
  throw new PedidoRechazado(rechazo(motivo));
}

async function resolverLinea(tx: Transaccion, linea: LineaSolicitada, sucursalId: string, ofertas: ReadonlyMap<string, number> | undefined): Promise<LineaResuelta> {
  if (linea.tipo === "cantidad") {
    const [fila] = await tx
      .select({
        precio: producto.precioCentavos,
        costo: producto.costoPromedioCentavos,
        activo: producto.activo,
        rastreo: categoria.rastreo,
      })
      .from(producto)
      .innerJoin(categoria, eq(categoria.id, producto.categoriaId))
      .where(eq(producto.id, linea.productoId));
    if (fila === undefined || !fila.activo) {
      return rechazar("no_encontrado");
    }
    if (fila.rastreo !== "por_cantidad") {
      return rechazar("linea_invalida");
    }
    return {
      clave: `c:${linea.productoId}`,
      productoId: linea.productoId,
      unidadId: null,
      cantidad: linea.cantidad,
      precioCentavos: precioCobrado(fila.precio, ofertas?.get(linea.productoId)),
      costoCentavos: fila.costo,
    };
  }
  const [fila] = await tx
    .select({
      productoId: unidad.productoId,
      sucursalId: unidad.sucursalId,
      costo: unidad.costoCentavos,
      precio: producto.precioCentavos,
      activo: producto.activo,
    })
    .from(unidad)
    .innerJoin(producto, eq(producto.id, unidad.productoId))
    .where(eq(unidad.id, linea.unidadId));
  if (fila === undefined || !fila.activo) {
    return rechazar("no_encontrado");
  }
  if (fila.sucursalId !== sucursalId) {
    return rechazar("no_disponible");
  }
  return {
    clave: `u:${linea.unidadId}`,
    productoId: fila.productoId,
    unidadId: linea.unidadId,
    cantidad: cantidadPositiva(1),
    precioCentavos: precioCobrado(fila.precio, ofertas?.get(fila.productoId)),
    costoCentavos: fila.costo,
  };
}

async function insertarPedido(tx: Transaccion, datos: DatosDePedido): Promise<{ readonly id: string; readonly codigo: string }> {
  for (let intento = 0; intento < 5; intento += 1) {
    const codigo = codigoDePedido((limite) => randomInt(limite));
    const [creado] = await tx
      .insert(pedido)
      .values({
        codigo,
        sucursalId: datos.sucursalId,
        clienteNombre: datos.clienteNombre,
        clienteTelefono: datos.clienteTelefono ?? null,
        estado: estadosDePedido.inicial,
        creadoPorId: datos.creadoPorId,
        tokenDeSeguimiento: datos.tokenDeSeguimiento ?? randomBytes(32).toString("base64url"),
        claveDeCreacion: datos.claveDeCreacion ?? null,
      })
      .onConflictDoNothing({ target: pedido.codigo })
      .returning({ id: pedido.id });
    if (creado !== undefined) {
      return { id: creado.id, codigo };
    }
  }
  throw new Error("No se pudo generar un código de pedido único");
}

/** Pedidos · Crear un pedido y reservar lo que pide sin vender de más */
export async function crearPedido(
  ejecutor: Ejecutor,
  datos: DatosDePedido,
): Promise<{ readonly ok: true; readonly pedidoId: string; readonly codigo: string } | Rechazo> {
  if (datos.lineas.length === 0) {
    return rechazo("pedido_vacio");
  }
  await vencerPedidosSegunPlazoDelComercio(ejecutor, datos.ahora);
  try {
    return await ejecutor.transaction(async (tx) => {
      const resueltas: LineaResuelta[] = [];
      for (const linea of datos.lineas) {
        resueltas.push(await resolverLinea(tx, linea, datos.sucursalId, datos.preciosDeOferta));
      }
      resueltas.sort((a, b) => a.clave.localeCompare(b.clave));
      const creado = await insertarPedido(tx, datos);
      for (const linea of resueltas) {
        const [lineaCreada] = await tx
          .insert(pedidoLinea)
          .values({
            pedidoId: creado.id,
            productoId: linea.productoId,
            unidadId: linea.unidadId,
            cantidad: linea.cantidad,
            precioCentavos: linea.precioCentavos,
            costoCentavos: linea.costoCentavos,
          })
          .returning({ id: pedidoLinea.id });
        if (lineaCreada === undefined) {
          throw new Error("No se pudo crear la línea del pedido");
        }
        const reservada =
          linea.unidadId === null
            ? await reservarPorCantidad(tx, {
                productoId: linea.productoId,
                sucursalId: datos.sucursalId,
                cantidad: linea.cantidad,
                pedidoLineaId: lineaCreada.id,
              })
            : await reservarUnidad(tx, linea.unidadId, lineaCreada.id);
        if (!reservada.ok) {
          throw new PedidoRechazado(reservada);
        }
      }
      await tx.insert(transicionDeEstado).values({
        entidad: "pedido",
        entidadId: creado.id,
        de: null,
        a: estadosDePedido.inicial,
        usuarioId: datos.creadoPorId,
      });
      if (datos.entrega !== undefined) {
        const [paquete] = await tx
          .insert(entrega)
          .values({ pedidoId: creado.id, direccion: datos.entrega.direccion, referencia: limpiarReferencia(datos.entrega.referencia), estado: estadosDeEntrega.inicial, tokenDeSeguimiento: datos.entrega.token })
          .returning({ id: entrega.id });
        if (paquete === undefined) {
          throw new Error("No se pudo crear la entrega del pedido");
        }
        await tx.insert(transicionDeEstado).values({ entidad: "entrega", entidadId: paquete.id, de: null, a: estadosDeEntrega.inicial, usuarioId: datos.creadoPorId });
      }
      return { ok: true, pedidoId: creado.id, codigo: creado.codigo } as const;
    });
  } catch (error) {
    if (error instanceof PedidoRechazado) {
      return error.rechazo;
    }
    throw error;
  }
}
