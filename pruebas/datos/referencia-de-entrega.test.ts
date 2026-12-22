import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listarEntregas } from "@/datos/entregas/consultas";
import { entrega, pedido } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { crearPedido } from "@/datos/pedidos/crear";
import { obtenerPedidoDeCliente } from "@/datos/pedidos/consultas";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;
let contador = 0;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(20), costoUnitarioCentavos: centavosNoNegativos(100) });
});
afterAll(async () => {
  await conexion.end();
});

async function pedidoConEntrega(referencia: string | null | undefined) {
  contador += 1;
  const tokenDeSeguimiento = `token-de-seguimiento-de-prueba-${contador}`;
  const creado = await crearPedido(db, {
    sucursalId: e.centroId,
    clienteNombre: "Marta Ruiz",
    clienteTelefono: "7000-0000",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(1) }],
    ahora: new Date(),
    tokenDeSeguimiento,
    entrega: { direccion: "Calle Los Pinos 12", token: `token-de-entrega-de-prueba-${contador}`, ...(referencia === undefined ? {} : { referencia }) },
  });
  if (!creado.ok) throw new Error(creado.motivo);
  const [fila] = await db.select({ codigo: pedido.codigo }).from(pedido).where(eq(pedido.id, creado.pedidoId));
  return { pedidoId: creado.pedidoId, codigo: fila?.codigo ?? "", token: tokenDeSeguimiento };
}

const referenciaGuardada = async (pedidoId: string) => (await db.select({ referencia: entrega.referencia }).from(entrega).where(eq(entrega.pedidoId, pedidoId)))[0]?.referencia;

describe("la referencia de una entrega vacía no existe", () => {
  it("crear un pedido con referencia vacía o en blanco guarda null", async () => {
    for (const referencia of ["", "   ", "\n\t", null, undefined]) {
      const { pedidoId } = await pedidoConEntrega(referencia);
      expect(await referenciaGuardada(pedidoId)).toBeNull();
    }
  });

  it("una referencia con texto se guarda sin espacios sobrantes", async () => {
    const { pedidoId } = await pedidoConEntrega("  Portón verde ");
    expect(await referenciaGuardada(pedidoId)).toBe("Portón verde");
  });

  it("una referencia vacía que ya estaba guardada se lee como null en las entregas y en el pedido de la tienda", async () => {
    const { pedidoId, codigo, token } = await pedidoConEntrega("Portón verde");
    for (const vacia of ["", "   "]) {
      await conexion`update entrega set referencia = ${vacia} where pedido_id = ${pedidoId}`;
      const filas = await listarEntregas(db, { de: { sucursales: "todas" }, ahora: new Date() });
      expect(filas.map((fila) => fila.referencia)).toEqual([null]);
      const deCliente = await obtenerPedidoDeCliente(db, { codigo, token, ahora: new Date() });
      expect(deCliente?.entrega?.referencia).toBeNull();
    }
  });
});
