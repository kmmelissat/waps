import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { esquemaAgente } from "@/config/agente";
import { corridaAgente, propuestaAgente } from "@/datos/esquema";
import { leerEntradaDelAgente } from "@/servidor/agente/lectura";
import { ejecutarRevisionProgramada, type OpcionesDeRevisionProgramada } from "@/servidor/agente/revision-programada";
import { conectarBasePrueba, crearEscenario, limpiarBase } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(5);
const secreto = "secreto-de-prueba-de-la-revision-programada";
const mensajes: string[] = [];

function opciones(extra: Partial<OpcionesDeRevisionProgramada> = {}): OpcionesDeRevisionProgramada {
  return {
    secreto,
    autorizacion: `Bearer ${secreto}`,
    limiteMs: 5000,
    registrar: (mensaje) => mensajes.push(mensaje),
    opcionesDeRevision: () =>
      Promise.resolve({ agente: esquemaAgente.parse(undefined), cliente: null, ahora: () => new Date(), zonaHoraria: "America/El_Salvador", leer: leerEntradaDelAgente }),
    ...extra,
  };
}

beforeEach(async () => {
  mensajes.length = 0;
  await limpiarBase(db);
  await crearEscenario(db);
});

afterAll(async () => {
  await conexion.end();
});

describe("revisión programada del agente", () => {
  it("rechaza sin secreto configurado, sin cabecera o con otro secreto, sin abrir corrida", async () => {
    for (const extra of [{ secreto: undefined }, { autorizacion: null }, { autorizacion: "Bearer otro" }]) {
      expect(await ejecutarRevisionProgramada(db, opciones(extra))).toEqual({ estado: "rechazado" });
    }
    expect(await db.select().from(corridaAgente)).toHaveLength(0);
  });

  it("con el secreto correcto corre la revisión con la lectura real y cierra la corrida", async () => {
    const resultado = await ejecutarRevisionProgramada(db, opciones());
    expect(resultado.estado).toBe("ok");
    const [corrida] = await db.select().from(corridaAgente);
    expect(corrida).toMatchObject({ completa: true, usoIa: false });
    const propuestas = await db.select().from(propuestaAgente);
    expect(propuestas.length).toBeGreaterThan(0);
    expect(propuestas.every((fila) => fila.tipo === "aviso" && fila.estado === "propuesta")).toBe(true);
  });

  it("si pasa del límite de duración responde agotado", async () => {
    const lento = opciones({ limiteMs: 20, opcionesDeRevision: () => new Promise(() => undefined) });
    expect(await ejecutarRevisionProgramada(db, lento)).toEqual({ estado: "agotado" });
  });

  it("si no se pueden leer los ajustes responde error", async () => {
    const roto = opciones({ opcionesDeRevision: () => Promise.reject(new Error("sin comercio")) });
    expect(await ejecutarRevisionProgramada(db, roto)).toEqual({ estado: "error" });
  });
});
