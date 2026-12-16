import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { cambiarEstadoDeEntrega, cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";
import { entrega, pedido, transicionDeEstado } from "@/datos/esquema";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";
import { eq } from "drizzle-orm";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

async function pedidoEn(estado: string): Promise<string> {
  const [fila] = await db
    .insert(pedido)
    .values({ codigo: `P-${Math.random().toString(36).slice(2, 8)}`, sucursalId: e.centroId, clienteNombre: "Cliente Uno", estado })
    .returning({ id: pedido.id });
  if (!fila) throw new Error("sin pedido");
  return fila.id;
}

async function entregaEn(estado: string): Promise<string> {
  const idPedido = await pedidoEn("pagado");
  const [fila] = await db
    .insert(entrega)
    .values({ pedidoId: idPedido, direccion: "Calle Ejemplo 1", estado, tokenDeSeguimiento: `t-${Math.random().toString(36).slice(2)}` })
    .returning({ id: entrega.id });
  if (!fila) throw new Error("sin entrega");
  return fila.id;
}

describe("el diagrama de estados es la única puerta", () => {
  it("pedidos: se permite exactamente lo que dibuja el diagrama", async () => {
    const estados = Object.keys(estadosDePedido.transiciones);
    for (const de of estados) {
      for (const a of estados) {
        const id = await pedidoEn(de);
        const resultado = await cambiarEstadoDePedido(db, { id, a, usuarioId: e.usuarioId, soloDesde: "cualquiera" });
        const permitido = estadosDePedido.transiciones[de]?.includes(a) ?? false;
        expect(resultado.ok, `${de} → ${a}`).toBe(permitido);
        const [fila] = await db.select().from(pedido).where(eq(pedido.id, id));
        expect(fila?.estado).toBe(permitido ? a : de);
      }
    }
  });

  it("entregas: se permite exactamente lo que dibuja el diagrama", async () => {
    const estados = Object.keys(estadosDeEntrega.transiciones);
    for (const de of estados) {
      for (const a of estados) {
        const id = await entregaEn(de);
        const resultado = await cambiarEstadoDeEntrega(db, { id, a, usuarioId: e.usuarioId });
        expect(resultado.ok, `${de} → ${a}`).toBe(estadosDeEntrega.transiciones[de]?.includes(a) ?? false);
      }
    }
  });

  it("rechaza estados que no existen y registra cada cambio en el historial", async () => {
    const id = await pedidoEn("reservado");
    expect((await cambiarEstadoDePedido(db, { id, a: "volando", usuarioId: null, soloDesde: "cualquiera" })).ok).toBe(false);
    expect((await cambiarEstadoDePedido(db, { id, a: "pagado", usuarioId: e.usuarioId, soloDesde: "cualquiera" })).ok).toBe(true);
    const historial = await db.select().from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, id));
    expect(historial.map((h) => [h.de, h.a])).toEqual([["reservado", "pagado"]]);
  });

  it("el mismo cambio pedido dos veces a la vez: solo uno se aplica", async () => {
    const id = await pedidoEn("pagado");
    const resultados = await Promise.all([
      cambiarEstadoDePedido(db, { id, a: "preparado", usuarioId: null, soloDesde: "cualquiera" }),
      cambiarEstadoDePedido(db, { id, a: "preparado", usuarioId: null, soloDesde: "cualquiera" }),
    ]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    const historial = await db.select().from(transicionDeEstado).where(eq(transicionDeEstado.entidadId, id));
    expect(historial).toHaveLength(1);
  });
});
