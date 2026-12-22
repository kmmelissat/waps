import { desc, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { esquemaAgente } from "@/config/agente";
import { corridaAgente, propuestaAgente } from "@/datos/esquema";
import { centavos } from "@/dominio/dinero";
import type { EntradaDelAgente } from "@/dominio/agente/detectores";
import { ejecutarRevisionDiaria, type OpcionesDeRevision } from "@/servidor/agente/revision";
import { crearClienteFalso } from "@/servidor/agente/modelo/falso";
import type { RespuestaDelModelo } from "@/servidor/agente/modelo/interfaz";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba(20);
let e: Escenario;
const ahora = new Date("2026-12-21T15:00:00Z");
const precio = { entrada: 1, entradaEnCache: 0.1, salida: 5 };
const agente = esquemaAgente.parse({ modelo: "modelo-de-prueba", precios: { "modelo-de-prueba": precio } });
const uso = { entrada: 2000, entradaEnCache: 0, escrituraEnCache: 0, salida: 500 };

function entrada(): EntradaDelAgente {
  return {
    existencias: [
      {
        productoId: e.accesorioId,
        producto: "Cargador",
        sucursalId: e.centroId,
        sucursal: "Sucursal Centro",
        disponible: 1,
        enCamino: 0,
        regla: { origen: "producto" },
        evaluacion: { estado: "reponer_ya", diasQueAlcanza: 2, puntoDeReorden: 6, cantidadSugerida: 10 },
      },
    ],
    suministros: new Map([[e.accesorioId, { proveedor: { id: e.proveedorId, nombre: "Proveedor Uno" }, costoUnitario: centavos(500) }]]),
    pedidosAtrasados: [],
    discrepancias: [],
    presupuestoDeCompras: centavos(100_000),
  };
}

function opciones(extra: Partial<OpcionesDeRevision> = {}): OpcionesDeRevision {
  return {
    agente,
    cliente: null,
    ahora: () => ahora,
    zonaHoraria: "America/El_Salvador",
    leer: () => Promise.resolve(entrada()),
    ...extra,
  };
}

function respuesta(texto: string): RespuestaDelModelo {
  return { texto, llamadas: [], uso, cortada: false };
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});

afterAll(async () => {
  await conexion.end();
});

describe("revisión diaria del agente", () => {
  it("sin modelo guarda propuestas con la plantilla y cierra la corrida sin costo", async () => {
    const resultado = await ejecutarRevisionDiaria(db, opciones());
    expect(resultado.estado).toBe("ok");
    const filas = await db.select().from(propuestaAgente);
    expect(filas).toHaveLength(1);
    expect(filas[0]?.tipo).toBe("compra");
    expect(filas[0]?.explicacion).toContain("Comprar 10 de Cargador");
    const [corrida] = await db.select().from(corridaAgente);
    expect(corrida).toMatchObject({ completa: true, usoIa: false, motivoSinIa: "sin_modelo", costoCentavos: 0 });
    expect(corrida?.fin).not.toBeNull();
  });

  it("no repite propuestas abiertas en una segunda corrida", async () => {
    await ejecutarRevisionDiaria(db, opciones());
    const segunda = await ejecutarRevisionDiaria(db, opciones());
    expect(segunda).toMatchObject({ estado: "ok", guardadas: 0, repetidas: 1 });
    expect(await db.select().from(propuestaAgente)).toHaveLength(1);
  });

  it("con modelo reescribe la explicación, registra el costo y no cambia los datos", async () => {
    const cliente = crearClienteFalso([respuesta(JSON.stringify(["Conviene comprar 10 de Cargador para Sucursal Centro: quedan 1 y el punto de reorden es 6."]))]);
    const resultado = await ejecutarRevisionDiaria(db, opciones({ cliente }));
    expect(resultado.estado).toBe("ok");
    expect(cliente.peticiones).toHaveLength(1);
    const [fila] = await db.select().from(propuestaAgente);
    expect(fila?.explicacion).toContain("Conviene comprar 10");
    expect(fila?.datos).toMatchObject({ tipo: "compra", cantidad: 10, costoTotal: 5000 });
    const [corrida] = await db.select().from(corridaAgente);
    expect(corrida).toMatchObject({ completa: true, usoIa: true, llamadasAlModelo: 1, tokensDeEntrada: 2000, tokensDeSalida: 500 });
    expect(corrida?.costoCentavos).toBeGreaterThan(0);
  });

  it("descarta una explicación del modelo que cambia las cifras", async () => {
    const cliente = crearClienteFalso([respuesta(JSON.stringify(["Conviene comprar 99 de Cargador."]))]);
    await ejecutarRevisionDiaria(db, opciones({ cliente }));
    const [fila] = await db.select().from(propuestaAgente);
    expect(fila?.explicacion).toContain("Comprar 10 de Cargador");
  });

  it("con el tope del día agotado no llama al modelo", async () => {
    await db.insert(corridaAgente).values({ inicio: new Date("2026-12-21T14:00:00Z"), costoCentavos: agente.gastoDiarioEnCentavos, usoIa: true });
    const cliente = crearClienteFalso([respuesta("[]")]);
    const resultado = await ejecutarRevisionDiaria(db, opciones({ cliente }));
    expect(resultado.estado).toBe("ok");
    expect(cliente.peticiones).toHaveLength(0);
    const [corrida] = await db.select().from(corridaAgente).where(eq(corridaAgente.usoIa, false));
    expect(corrida?.motivoSinIa).toBe("sin_presupuesto");
    expect(await db.select().from(propuestaAgente)).toHaveLength(1);
  });

  it("el gasto de ayer no cuenta para el tope de hoy", async () => {
    await db.insert(corridaAgente).values({ inicio: new Date("2026-12-20T14:00:00Z"), costoCentavos: agente.gastoDiarioEnCentavos, usoIa: true });
    const cliente = crearClienteFalso([respuesta(JSON.stringify(["Comprar 10 de Cargador."]))]);
    await ejecutarRevisionDiaria(db, opciones({ cliente }));
    expect(cliente.peticiones).toHaveLength(1);
  });

  it("si el modelo falla usa la plantilla y la corrida queda completa", async () => {
    const cliente = { responder: () => Promise.reject(new Error("caído")) };
    const resultado = await ejecutarRevisionDiaria(db, opciones({ cliente }));
    expect(resultado.estado).toBe("ok");
    const [fila] = await db.select().from(propuestaAgente);
    expect(fila?.explicacion).toContain("Comprar 10 de Cargador");
    const [corrida] = await db.select().from(corridaAgente);
    expect(corrida).toMatchObject({ completa: true, usoIa: false, motivoSinIa: "fallo_del_modelo" });
  });

  it("si la lectura falla cierra la corrida como incompleta y no guarda nada", async () => {
    const resultado = await ejecutarRevisionDiaria(db, opciones({ leer: () => Promise.reject(new Error("sin base")) }));
    expect(resultado.estado).toBe("error");
    const [corrida] = await db.select().from(corridaAgente).orderBy(desc(corridaAgente.inicio));
    expect(corrida).toMatchObject({ completa: false, usoIa: false });
    expect(corrida?.fin).not.toBeNull();
    expect(await db.select().from(propuestaAgente)).toHaveLength(0);
  });
});
