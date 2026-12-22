import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { estadoDePedidoSinPagar, estadoDePedidoVencido } from "@/config/estados";
import type { Ejecutor } from "@/datos/cliente";
import { pedido } from "@/datos/esquema";
import { ejecutarVencimientoProgramado } from "@/servidor/vencer-reservas";
import { conectarBasePrueba, limpiarBase, crearEscenario, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(5);
const secreto = "secreto-de-prueba-del-vencimiento-programado";
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

async function pedidoAtrasado(): Promise<string> {
  const [creado] = await db
    .insert(pedido)
    .values({
      codigo: `P-${Math.random().toString(36).slice(2, 8)}`,
      sucursalId: e.centroId,
      clienteNombre: "Cliente Uno",
      estado: estadoDePedidoSinPagar,
      creadoEn: new Date(Date.now() - 400 * 3_600_000),
    })
    .returning({ id: pedido.id });
  if (!creado) throw new Error("sin pedido");
  return creado.id;
}

async function estadoDe(id: string) {
  const [fila] = await db.select().from(pedido).where(eq(pedido.id, id));
  return fila?.estado;
}

const base = { ahora: () => new Date(), limiteMs: 5000, registrar: () => undefined };

describe("vencimiento programado de reservas", () => {
  it("rechaza si no hay secreto configurado", async () => {
    const id = await pedidoAtrasado();
    const r = await ejecutarVencimientoProgramado(db, { ...base, secreto: undefined, autorizacion: "Bearer undefined" });
    expect(r.estado).toBe("rechazado");
    expect(await estadoDe(id)).toBe(estadoDePedidoSinPagar);
  });

  it("rechaza con un secreto equivocado o sin cabecera", async () => {
    const id = await pedidoAtrasado();
    expect((await ejecutarVencimientoProgramado(db, { ...base, secreto, autorizacion: "Bearer otro" })).estado).toBe("rechazado");
    expect((await ejecutarVencimientoProgramado(db, { ...base, secreto, autorizacion: null })).estado).toBe("rechazado");
    expect(await estadoDe(id)).toBe(estadoDePedidoSinPagar);
  });

  it("vence los pedidos atrasados y registra cuántos", async () => {
    const id = await pedidoAtrasado();
    const mensajes: string[] = [];
    const r = await ejecutarVencimientoProgramado(db, {
      ...base,
      secreto,
      autorizacion: `Bearer ${secreto}`,
      registrar: (m) => mensajes.push(m),
    });
    expect(r).toEqual({ estado: "ok", vencidos: 1 });
    expect(await estadoDe(id)).toBe(estadoDePedidoVencido);
    expect(mensajes.join(" ")).toContain("1");
  });

  it("corta con un límite de duración", async () => {
    const colgado = (): unknown =>
      new Proxy(function () {}, { get: (_objetivo, clave) => (clave === "then" ? () => undefined : colgado()), apply: () => colgado() });
    const r = await ejecutarVencimientoProgramado(colgado() as Ejecutor, { ...base, secreto, autorizacion: `Bearer ${secreto}`, limiteMs: 5 });
    expect(r.estado).toBe("agotado");
  });
});
