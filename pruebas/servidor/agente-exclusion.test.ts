import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { esquemaAgente } from "@/config/agente";
import { corridaAgente } from "@/datos/esquema";
import { crearExclusion } from "@/servidor/agente/exclusion";
import { leerEntradaDelAgente } from "@/servidor/agente/lectura";
import { ejecutarRevisionExclusiva, type OpcionesDeRevision } from "@/servidor/agente/revision";
import { ejecutarRevisionProgramada, type OpcionesDeRevisionProgramada } from "@/servidor/agente/revision-programada";
import { conectarBasePrueba, crearEscenario, limpiarBase } from "../ayudas/base";

function compuerta() {
  let abrir: () => void = () => undefined;
  const abierta = new Promise<void>((resolver) => {
    abrir = resolver;
  });
  return { abierta, abrir };
}

describe("exclusión", () => {
  it("mientras un trabajo corre, otro intento queda ocupado y no se ejecuta", async () => {
    const exclusion = crearExclusion({ vigenciaMs: 60_000, ahora: () => 0 });
    const puerta = compuerta();
    let ejecuciones = 0;
    const primero = exclusion.intentar(async () => {
      ejecuciones += 1;
      await puerta.abierta;
      return "uno";
    });
    const segundo = await exclusion.intentar(() => {
      ejecuciones += 1;
      return Promise.resolve("dos");
    });
    expect(segundo).toEqual({ ocupada: true });
    puerta.abrir();
    expect(await primero).toEqual({ ocupada: false, resultado: "uno" });
    expect(ejecuciones).toBe(1);
  });

  it("al terminar, aunque falle, se puede volver a correr", async () => {
    const exclusion = crearExclusion({ vigenciaMs: 60_000, ahora: () => 0 });
    await expect(exclusion.intentar(() => Promise.reject(new Error("falló")))).rejects.toThrow("falló");
    expect(await exclusion.intentar(() => Promise.resolve(1))).toEqual({ ocupada: false, resultado: 1 });
  });

  it("un trabajo colgado más allá de su vigencia no bloquea para siempre", async () => {
    let reloj = 0;
    const exclusion = crearExclusion({ vigenciaMs: 1000, ahora: () => reloj });
    void exclusion.intentar(() => new Promise<never>(() => undefined));
    reloj = 999;
    expect(await exclusion.intentar(() => Promise.resolve(1))).toEqual({ ocupada: true });
    reloj = 1001;
    expect(await exclusion.intentar(() => Promise.resolve(2))).toEqual({ ocupada: false, resultado: 2 });
  });
});

describe("dos revisiones no corren a la vez, tampoco la programada con la manual", () => {
  const { db, sql: conexion } = conectarBasePrueba(5);
  const secreto = "secreto-de-prueba-de-la-revision-programada";

  beforeEach(async () => {
    await limpiarBase(db);
    await crearEscenario(db);
  });
  afterAll(async () => {
    await conexion.end();
  });

  function revision(espera: Promise<void> | null): OpcionesDeRevision {
    return {
      agente: esquemaAgente.parse(undefined),
      cliente: null,
      ahora: () => new Date(),
      zonaHoraria: "America/El_Salvador",
      leer: async (ejecutor, ahora) => {
        await espera;
        return leerEntradaDelAgente(ejecutor, ahora);
      },
    };
  }

  function programada(espera: Promise<void> | null): OpcionesDeRevisionProgramada {
    return { secreto, autorizacion: `Bearer ${secreto}`, limiteMs: 10_000, registrar: () => undefined, opcionesDeRevision: () => Promise.resolve(revision(espera)) };
  }

  it("una revisión manual mientras corre otra responde ocupada y no abre corrida", async () => {
    const puerta = compuerta();
    const primera = ejecutarRevisionExclusiva(db, revision(puerta.abierta));
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(await ejecutarRevisionExclusiva(db, revision(null))).toEqual({ estado: "ocupada" });
    puerta.abrir();
    expect((await primera).estado).toBe("ok");
    expect(await db.select().from(corridaAgente)).toHaveLength(1);
    expect((await ejecutarRevisionExclusiva(db, revision(null))).estado).toBe("ok");
  });

  it("la revisión programada responde ocupada si hay una manual en curso", async () => {
    const puerta = compuerta();
    const manual = ejecutarRevisionExclusiva(db, revision(puerta.abierta));
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(await ejecutarRevisionProgramada(db, programada(null))).toEqual({ estado: "ocupada" });
    puerta.abrir();
    await manual;
    expect(await db.select().from(corridaAgente)).toHaveLength(1);
  });

  it("la revisión manual responde ocupada si hay una programada en curso", async () => {
    const puerta = compuerta();
    const delCron = ejecutarRevisionProgramada(db, programada(puerta.abierta));
    await new Promise((resolver) => setTimeout(resolver, 50));
    expect(await ejecutarRevisionExclusiva(db, revision(null))).toEqual({ estado: "ocupada" });
    puerta.abrir();
    expect((await delCron).estado).toBe("ok");
    expect(await db.select().from(corridaAgente)).toHaveLength(1);
  });
});
