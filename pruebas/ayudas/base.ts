import { leerEntorno } from "@/config/entorno";
import { exigirBaseLocal } from "@/datos/base-local";
import { crearConexion, type BaseDeDatos } from "@/datos/cliente";
import { reiniciarBase } from "@/datos/reiniciar-base";
import { categoria, producto, proveedor, sucursal, usuario } from "@/datos/esquema";

export function conectarBasePrueba(maximoDeConexiones = 10) {
  const { DATABASE_URL: urlBase } = leerEntorno();
  exigirBaseLocal(urlBase);
  return crearConexion(urlBase, maximoDeConexiones);
}

export async function limpiarBase(db: BaseDeDatos): Promise<void> {
  await reiniciarBase(db, leerEntorno().DATABASE_URL);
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
  return `ID-${Date.now()}-${contadorDeUnidades}`;
}
