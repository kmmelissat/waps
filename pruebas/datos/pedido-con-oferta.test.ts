import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { crearPedido } from "@/datos/pedidos/crear";
import { lineasVendidas } from "@/datos/pedidos/lineas-vendidas";
import { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(10);
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await registrarEntradaPorCantidad(db, { productoId: e.accesorioId, sucursalId: e.centroId, cantidad: cantidadPositiva(50), costoUnitarioCentavos: centavosNoNegativos(200) });
});
afterAll(async () => {
  await conexion.end();
});

const rango = { desde: new Date(Date.now() - 86_400_000), hasta: new Date(Date.now() + 86_400_000) };

async function vender(ofertas?: ReadonlyMap<string, number>) {
  const creado = await crearPedido(db, {
    sucursalId: e.centroId,
    clienteNombre: "Cliente",
    creadoPorId: e.usuarioId,
    lineas: [{ tipo: "cantidad", productoId: e.accesorioId, cantidad: cantidadPositiva(2) }],
    ahora: new Date(),
    ...(ofertas === undefined ? {} : { preciosDeOferta: ofertas }),
  });
  if (!creado.ok) throw new Error(creado.motivo);
  await cambiarEstadoDePedido(db, { id: creado.pedidoId, a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  return (await lineasVendidas(db, { alcance: "todas", ...rango }))[0];
}

describe("pedido con precio de oferta", () => {
  it("cobra el precio de oferta cuando es menor que el de lista", async () => {
    const linea = await vender(new Map([[e.accesorioId, 400]]));
    expect(linea?.precio).toBe(400);
  });

  it("cobra el precio de lista cuando no hay oferta", async () => {
    const linea = await vender();
    expect(linea?.precio).toBe(500);
  });

  it("nunca cobra más que la lista, aunque la oferta sea mayor", async () => {
    const linea = await vender(new Map([[e.accesorioId, 900]]));
    expect(linea?.precio).toBe(500);
  });
});
