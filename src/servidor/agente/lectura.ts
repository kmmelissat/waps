import { revisionDelAgente } from "@/config/revision-del-agente";
import { cantidadesEnCamino, gastoComprometidoEnCompras } from "@/datos/agente/ordenes";
import { consultarPedidosAtrasados } from "@/datos/agente/atrasados";
import type { Ejecutor } from "@/datos/cliente";
import { ajustesDeQuiebresDelComercio, horasParaPagarDelComercio } from "@/datos/comercio";
import { leerProductosDescuadrados, leerSuministros } from "@/datos/inventario/lectura-del-agente";
import { leerQuiebres } from "@/datos/inventario/quiebres";
import type { EntradaDelAgente, Suministro } from "@/dominio/agente/detectores";
import { centavos } from "@/dominio/dinero";

/** Agente · Leer de la base todo lo que la revisión diaria necesita para detectar propuestas */
export async function leerEntradaDelAgente(ejecutor: Ejecutor, ahora: Date): Promise<EntradaDelAgente> {
  const [ajustes, horasParaPagar, enCamino, comprometido, suministros, descuadrados] = await Promise.all([
    ajustesDeQuiebresDelComercio(ejecutor),
    horasParaPagarDelComercio(ejecutor),
    cantidadesEnCamino(ejecutor),
    gastoComprometidoEnCompras(ejecutor),
    leerSuministros(ejecutor),
    leerProductosDescuadrados(ejecutor),
  ]);
  const [filas, atrasados] = await Promise.all([
    leerQuiebres(ejecutor, { sucursalesIds: "todas", ahora, ajustes }),
    consultarPedidosAtrasados(ejecutor, {
      alcance: "todas",
      ahora,
      umbrales: {
        horasParaPagar,
        horasDeAvisoAntesDeVencer: revisionDelAgente.horasDeAvisoAntesDeVencer,
        horasPagadoSinPreparar: revisionDelAgente.horasPagadoSinPreparar,
        horasEntregaSinAsignar: revisionDelAgente.horasEntregaSinAsignar,
      },
    }),
  ]);
  const camino = new Map(enCamino.map((fila) => [`${fila.productoId}:${fila.sucursalId}`, fila.cantidad]));
  const mapaDeSuministros = new Map<string, Suministro>(
    suministros.map((fila) => [
      fila.productoId,
      {
        proveedor: fila.proveedorId === null || fila.proveedor === null ? null : { id: fila.proveedorId, nombre: fila.proveedor },
        costoUnitario: fila.costoPromedioCentavos > 0 ? centavos(fila.costoPromedioCentavos) : null,
      },
    ]),
  );
  return {
    existencias: filas.map((fila) => ({
      productoId: fila.productoId,
      producto: fila.producto,
      sucursalId: fila.sucursalId,
      sucursal: fila.sucursal,
      disponible: fila.disponible,
      enCamino: camino.get(`${fila.productoId}:${fila.sucursalId}`) ?? 0,
      regla: { origen: fila.regla.origen },
      evaluacion: fila.evaluacion,
    })),
    suministros: mapaDeSuministros,
    pedidosAtrasados: atrasados,
    discrepancias: descuadrados,
    presupuestoDeCompras: centavos(Math.max(0, revisionDelAgente.presupuestoDeComprasEnCentavos - comprometido)),
  };
}
