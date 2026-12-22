import { centavos, formatearUsd } from "../dinero";
import type { ClaseDeAtraso, DatoFaltante, Propuesta } from "./propuestas";

const textosDeDatos: Readonly<Record<DatoFaltante, string>> = {
  historial_de_ventas: "historial de ventas",
  regla_de_reorden: "regla de reorden",
  proveedor: "proveedor",
  costo: "costo",
};

const textosDeAtraso: Readonly<Record<ClaseDeAtraso, (codigo: string, sucursal: string, horas: number) => string>> = {
  sin_pagar_por_vencer: (codigo, sucursal, horas) => `El pedido ${codigo} de ${sucursal} sigue sin pagar y está por vencer (${horas} h).`,
  pagado_sin_preparar: (codigo, sucursal, horas) => `El pedido ${codigo} de ${sucursal} está pagado y sin preparar (${horas} h).`,
  entrega_sin_asignar: (codigo, sucursal, horas) => `El pedido ${codigo} de ${sucursal} tiene la entrega sin repartidor (${horas} h).`,
  entrega_fallida: (codigo, sucursal, horas) => `La entrega del pedido ${codigo} de ${sucursal} falló (${horas} h).`,
};

const maximoDeFaltantesMostrados = 5;

function enumerar(textos: readonly string[]): string {
  return textos.length < 2 ? textos.join("") : `${textos.slice(0, -1).join(", ")} y ${textos.at(-1) ?? ""}`;
}

/** Agente · Explicar una propuesta con una plantilla, sin IA */
export function explicarPropuesta(propuesta: Propuesta): string {
  if (propuesta.tipo === "compra") {
    const { cantidad, producto, sucursal, proveedor, costoTotal, disponible, puntoDeReorden, enCamino, diasQueAlcanza } = propuesta;
    const camino = enCamino > 0 ? ` En camino: ${enCamino}.` : "";
    const dias = diasQueAlcanza === null ? "" : ` Alcanza para ${Math.floor(diasQueAlcanza)} días.`;
    return `Comprar ${cantidad} de ${producto} para ${sucursal} a ${proveedor}, por ${formatearUsd(centavos(costoTotal))}. Disponible: ${disponible}; punto de reorden: ${puntoDeReorden}.${camino}${dias}`;
  }
  if (propuesta.tipo === "traslado") {
    const { cantidad, producto, origen, destino, disponibleOrigen, puntoDeReordenOrigen, disponibleDestino, puntoDeReordenDestino } = propuesta;
    return `Trasladar ${cantidad} de ${producto} de ${origen} a ${destino}. ${destino} tiene ${disponibleDestino} (reorden: ${puntoDeReordenDestino}) y ${origen} tiene ${disponibleOrigen} (reorden: ${puntoDeReordenOrigen}).`;
  }
  switch (propuesta.motivo) {
    case "faltan_datos": {
      const { items } = propuesta;
      const textoDe = (faltan: readonly DatoFaltante[]) => enumerar(faltan.map((dato) => textosDeDatos[dato]));
      if (items.length === 1 && items[0] !== undefined) {
        const [unico] = items;
        return `Faltan datos de ${unico.producto} en ${unico.sucursal}: ${textoDe(unico.faltan)}. ¿Puedes completarlos?`;
      }
      const mostrados = items.slice(0, maximoDeFaltantesMostrados).map((item) => `${item.producto} en ${item.sucursal} (${textoDe(item.faltan)})`);
      const resto = items.length - mostrados.length;
      const cola = resto > 0 ? `; y ${resto} más` : "";
      return `Faltan datos en ${items.length} productos, del más urgente al menos urgente: ${mostrados.join("; ")}${cola}. ¿Puedes completarlos?`;
    }
    case "presupuesto":
      return `${propuesta.producto} en ${propuesta.sucursal} necesita reposición (disponible: ${propuesta.disponible}), pero la compra no cabe en el presupuesto.`;
    case "inventario_no_cuadra":
      return `Las existencias de ${propuesta.producto} no cuadran con sus movimientos. Revísalo: mientras tanto no propongo compras ni traslados.`;
    case "pedido_atrasado":
      return textosDeAtraso[propuesta.clase](propuesta.codigo, propuesta.sucursal, propuesta.horas);
  }
}
