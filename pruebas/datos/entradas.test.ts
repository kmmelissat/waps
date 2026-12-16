import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { categoria, existencia, movimientoInventario, producto, unidad } from "@/datos/esquema";
import { registrarEntradaPorCantidad } from "@/datos/inventario/por-cantidad";
import { registrarEntradaDeUnidad } from "@/datos/inventario/por-unidad";
import { cantidadPositiva, centavosNoNegativos } from "@/dominio/dinero";
import { completarImei } from "@/dominio/imei";
import { conectarBasePrueba, crearEscenario, identificadorUnico, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
});
afterAll(async () => {
  await conexion.end();
});

function equipo(identificador: string, productoId = e.equipoId) {
  return registrarEntradaDeUnidad(db, {
    productoId,
    sucursalId: e.centroId,
    identificador,
    condicion: "nuevo",
    costoCentavos: centavosNoNegativos(15000),
  });
}

function accesorio(productoId = e.accesorioId) {
  return registrarEntradaPorCantidad(db, {
    productoId,
    sucursalId: e.centroId,
    cantidad: cantidadPositiva(3),
    costoUnitarioCentavos: centavosNoNegativos(100),
  });
}

async function nadaRegistrado() {
  expect(await db.select().from(unidad)).toEqual([]);
  expect(await db.select().from(existencia)).toEqual([]);
  expect(await db.select().from(movimientoInventario)).toEqual([]);
}

describe("entrada de equipos con identificador", () => {
  it("acepta un IMEI válido", async () => {
    const resultado = await equipo(identificadorUnico());
    expect(resultado.ok).toBe(true);
    expect(await db.select().from(unidad)).toHaveLength(1);
  });

  it("rechaza un IMEI con el dígito de control mal y no deja nada registrado", async () => {
    const valido = completarImei("49015420323751");
    const malo = `${valido.slice(0, 14)}${(Number(valido[14]) + 1) % 10}`;
    expect(await equipo(malo)).toEqual({ ok: false, motivo: "identificador_invalido" });
    await nadaRegistrado();
  });

  it("rechaza un identificador que no tiene forma de IMEI", async () => {
    for (const texto of ["", "   ", "ABC-123", "12345", "49015420323751A"]) {
      expect(await equipo(texto), texto).toEqual({ ok: false, motivo: "identificador_invalido" });
    }
    await nadaRegistrado();
  });

  it("rechaza registrar por unidad un producto que se rastrea por cantidad", async () => {
    expect(await equipo(identificadorUnico(), e.accesorioId)).toEqual({ ok: false, motivo: "rastreo_incorrecto" });
    await nadaRegistrado();
  });

  it("rechaza un producto que no existe", async () => {
    expect(await equipo(identificadorUnico(), "00000000-0000-4000-8000-000000000000")).toEqual({
      ok: false,
      motivo: "no_encontrado",
    });
    await nadaRegistrado();
  });

  it("una categoría con validación libre acepta cualquier texto con contenido, pero no uno vacío", async () => {
    const [libre] = await db
      .insert(categoria)
      .values({ codigo: "relojes", nombre: "Relojes", rastreo: "por_unidad", etiquetaIdentificador: "Serie", validacionIdentificador: "libre" })
      .returning({ id: categoria.id });
    const [reloj] = await db
      .insert(producto)
      .values({ categoriaId: libre?.id ?? "", sku: "REL-1", nombre: "Reloj", precioCentavos: 9000 })
      .returning({ id: producto.id });
    const productoId = reloj?.id ?? "";
    expect((await equipo("SERIE-ABC-1", productoId)).ok).toBe(true);
    expect(await equipo("   ", productoId)).toEqual({ ok: false, motivo: "identificador_invalido" });
    expect(await db.select().from(unidad).where(eq(unidad.productoId, productoId))).toHaveLength(1);
  });
});

describe("entrada de mercadería por cantidad", () => {
  it("acepta un producto que se rastrea por cantidad", async () => {
    expect((await accesorio()).ok).toBe(true);
    expect((await db.select().from(existencia))[0]?.cantidad).toBe(3);
  });

  it("rechaza un equipo que se rastrea por unidad y no cambia su costo ni su stock", async () => {
    expect(await accesorio(e.equipoId)).toEqual({ ok: false, motivo: "rastreo_incorrecto" });
    await nadaRegistrado();
    const [fila] = await db.select().from(producto).where(eq(producto.id, e.equipoId));
    expect(fila?.costoPromedioCentavos).toBe(0);
  });

  it("rechaza un producto que no existe", async () => {
    expect(await accesorio("00000000-0000-4000-8000-000000000000")).toEqual({ ok: false, motivo: "no_encontrado" });
    await nadaRegistrado();
  });
});
