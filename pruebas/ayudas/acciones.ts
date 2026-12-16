export function accionesQueCambianPedidosSinVencer(texto: string): string[] {
  const partes = texto.split(/export const (\w+) = definirAccion\(/);
  const infractoras: string[] = [];
  for (let i = 1; i < partes.length; i += 2) {
    const nombre = partes[i] ?? "";
    const cuerpo = partes[i + 1] ?? "";
    const cambio = cuerpo.indexOf("cambiarEstadoDePedido(");
    if (cambio === -1) {
      continue;
    }
    const vencimiento = cuerpo.indexOf("vencerPedidosSegunPlazoDelComercio(");
    if (vencimiento === -1 || vencimiento > cambio) {
      infractoras.push(nombre);
    }
  }
  return infractoras;
}
