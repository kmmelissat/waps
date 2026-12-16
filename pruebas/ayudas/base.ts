import { leerEntorno } from "@/config/entorno";
import { conectarBaseLocal, type BaseLocal } from "@/datos/base-local";
import type { BaseDeDatos } from "@/datos/cliente";
import type { Rechazo } from "@/datos/inventario/resultado";
import { completarImei } from "@/dominio/imei";
import { reiniciarBase } from "@/datos/reiniciar-base";
import { categoria, pedido, pedidoLinea, producto, proveedor, sucursal, usuario } from "@/datos/esquema";

export function conectarBasePrueba(maximoDeConexiones = 10) {
  return conectarBaseLocal(leerEntorno().DATABASE_URL, maximoDeConexiones);
}

export async function limpiarBase(db: BaseLocal): Promise<void> {
  await reiniciarBase(db);
}

export interface Escenario {
  readonly centroId: string;
  readonly norteId: string;
  readonly categoriaEquiposId: string;
  readonly categoriaAccesoriosId: string;
  readonly proveedorId: string;
  readonly accesorioId: string;
  readonly equipoId: string;
  readonly usuarioId: string;
}

export async function crearEscenario(db: BaseDeDatos): Promise<Escenario> {
  const [centro, norte] = await db
    .insert(sucursal)
    .values([
      { codigo: "centro", nombre: "Sucursal Centro" },
      { codigo: "norte", nombre: "Sucursal Norte" },
    ])
    .returning({ id: sucursal.id });
  const [equipos, accesorios] = await db
    .insert(categoria)
    .values([
      { codigo: "equipos", nombre: "Equipos", rastreo: "por_unidad", etiquetaIdentificador: "IMEI", validacionIdentificador: "imei" },
      { codigo: "accesorios", nombre: "Accesorios", rastreo: "por_cantidad" },
    ])
    .returning({ id: categoria.id });
  const [proveedorCreado] = await db.insert(proveedor).values({ nombre: "Proveedor Uno", diasDeEntrega: 5 }).returning({ id: proveedor.id });
  const [accesorio, equipo] = await db
    .insert(producto)
    .values([
      { categoriaId: accesorios?.id ?? "", sku: "ACC-1", nombre: "Cable USB-C", precioCentavos: 500 },
      { categoriaId: equipos?.id ?? "", sku: "EQ-1", nombre: "Teléfono Alfa", precioCentavos: 20000 },
    ])
    .returning({ id: producto.id });
  const [persona] = await db
    .insert(usuario)
    .values({ nombre: "Prueba", correo: "prueba@ejemplo.test", claveHash: "x", rol: "dueno" })
    .returning({ id: usuario.id });
  if (!centro || !norte || !equipos || !accesorios || !proveedorCreado || !accesorio || !equipo || !persona) {
    throw new Error("No se pudo crear el escenario de prueba");
  }
  return {
    centroId: centro.id,
    norteId: norte.id,
    categoriaEquiposId: equipos.id,
    categoriaAccesoriosId: accesorios.id,
    proveedorId: proveedorCreado.id,
    accesorioId: accesorio.id,
    equipoId: equipo.id,
    usuarioId: persona.id,
  };
}

let contadorDeUnidades = 0;

export function identificadorUnico(): string {
  contadorDeUnidades += 1;
  return completarImei(`${String(Date.now() % 1_000_000_000).padStart(9, "0")}${String(contadorDeUnidades % 100_000).padStart(5, "0")}`);
}

let contadorDeLineas = 0;

export async function crearLineaDePedido(
  db: BaseDeDatos,
  escenario: Escenario,
  opciones: { readonly productoId?: string; readonly unidadId?: string } = {},
): Promise<string> {
  contadorDeLineas += 1;
  const [creado] = await db
    .insert(pedido)
    .values({
      codigo: `P-LINEA-${contadorDeLineas}-${Math.random().toString(36).slice(2, 8)}`,
      sucursalId: escenario.centroId,
      clienteNombre: "Cliente de prueba",
      estado: "reservado",
    })
    .returning({ id: pedido.id });
  const [linea] = await db
    .insert(pedidoLinea)
    .values({
      pedidoId: creado?.id ?? "",
      productoId: opciones.productoId ?? (opciones.unidadId === undefined ? escenario.accesorioId : escenario.equipoId),
      unidadId: opciones.unidadId ?? null,
      cantidad: 1,
      precioCentavos: 500,
      costoCentavos: 100,
    })
    .returning({ id: pedidoLinea.id });
  if (!linea) {
    throw new Error("No se pudo crear la línea de pedido de prueba");
  }
  return linea.id;
}

export async function idDeUnidad(entrada: Promise<{ readonly ok: true; readonly unidadId: string } | Rechazo>): Promise<string> {
  const resultado = await entrada;
  if (!resultado.ok) {
    throw new Error(`No se pudo registrar el equipo: ${resultado.motivo}`);
  }
  return resultado.unidadId;
}
