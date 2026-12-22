import type { Centavos } from "./tipos";

export interface PedidoParaClientes {
  readonly id: string;
  readonly codigo: string;
  readonly sucursalId: string;
  readonly sucursal: string;
  readonly clienteNombre: string;
  readonly clienteTelefono: string | null;
  readonly estado: string;
  readonly total: Centavos;
  readonly productos: readonly { readonly nombre: string; readonly cantidad: number }[];
  readonly creadoEn: Date;
}

export interface EstadosParaClientes {
  readonly sinPagar: string;
  readonly cancelado: string;
  readonly cerrados: readonly string[];
}

export interface Cliente {
  readonly clave: string;
  readonly nombre: string;
  readonly telefono: string | null;
  readonly totalComprado: number;
  readonly cantidadDeCompras: number;
  readonly ultimaCompra: Date | null;
  readonly pendientes: number;
  readonly ultimaActividad: Date;
  readonly pedidos: readonly PedidoParaClientes[];
}

const minimoDeDigitosDeTelefono = 7;
const maximoDeDigitosDeTelefono = 15;

function soloDigitos(texto: string | null): string {
  return (texto ?? "").replace(/\D/g, "");
}

function sinTildes(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Clientes · Identificar a un cliente por su teléfono, o por su nombre si no dejó teléfono */
export function claveDeCliente(telefono: string | null, nombre: string): string {
  const digitos = soloDigitos(telefono);
  if (digitos.length >= minimoDeDigitosDeTelefono && digitos.length <= maximoDeDigitosDeTelefono) {
    return `t${digitos}`;
  }
  return `n${Buffer.from(sinTildes(nombre), "utf8").toString("base64url")}`;
}

function esCompra(pedido: PedidoParaClientes, estados: EstadosParaClientes): boolean {
  return pedido.estado !== estados.sinPagar && pedido.estado !== estados.cancelado;
}

/** Clientes · Juntar los pedidos de cada cliente con lo comprado, la última compra y lo pendiente */
export function agruparClientes(pedidos: readonly PedidoParaClientes[], estados: EstadosParaClientes): Cliente[] {
  const porClave = new Map<string, PedidoParaClientes[]>();
  for (const pedido of pedidos) {
    const clave = claveDeCliente(pedido.clienteTelefono, pedido.clienteNombre);
    porClave.set(clave, [...(porClave.get(clave) ?? []), pedido]);
  }
  const clientes: Cliente[] = [];
  for (const [clave, suyos] of porClave) {
    const ordenados = [...suyos].sort((a, b) => b.creadoEn.getTime() - a.creadoEn.getTime() || a.codigo.localeCompare(b.codigo));
    const reciente = ordenados[0];
    if (reciente === undefined) {
      continue;
    }
    const compras = ordenados.filter((pedido) => esCompra(pedido, estados));
    clientes.push({
      clave,
      nombre: reciente.clienteNombre,
      telefono: ordenados.find((pedido) => soloDigitos(pedido.clienteTelefono) !== "")?.clienteTelefono ?? null,
      totalComprado: compras.reduce((suma, pedido) => suma + pedido.total, 0),
      cantidadDeCompras: compras.length,
      ultimaCompra: compras[0]?.creadoEn ?? null,
      pendientes: ordenados.filter((pedido) => !estados.cerrados.includes(pedido.estado)).length,
      ultimaActividad: reciente.creadoEn,
      pedidos: ordenados,
    });
  }
  return clientes.sort((a, b) => b.ultimaActividad.getTime() - a.ultimaActividad.getTime() || a.nombre.localeCompare(b.nombre, "es"));
}

/** Clientes · Filtrar la lista por nombre o por parte del teléfono */
export function buscarClientes(clientes: readonly Cliente[], busqueda: string): Cliente[] {
  const texto = sinTildes(busqueda);
  const digitos = soloDigitos(busqueda);
  if (texto === "") {
    return [...clientes];
  }
  return clientes.filter((cliente) => sinTildes(cliente.nombre).includes(texto) || (digitos !== "" && soloDigitos(cliente.telefono).includes(digitos)));
}

/** Clientes · Armar el enlace de WhatsApp del cliente, completando el país con el número del comercio */
export function enlaceDeWhatsappDeCliente(telefono: string | null, numeroDelComercio: string | undefined, mensaje: string): string | null {
  const digitos = soloDigitos(telefono);
  if (digitos.length < minimoDeDigitosDeTelefono || digitos.length > maximoDeDigitosDeTelefono) {
    return null;
  }
  const comercio = soloDigitos(numeroDelComercio ?? "");
  const completo = comercio.length > digitos.length && digitos.length <= 10 ? `${comercio.slice(0, comercio.length - digitos.length)}${digitos}` : digitos;
  if (completo.length === digitos.length && digitos.length <= 10) {
    return null;
  }
  return `https://wa.me/${completo}?text=${encodeURIComponent(mensaje)}`;
}
