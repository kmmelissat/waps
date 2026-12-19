import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { estadosDeCarga } from "@/config/estados";
import { aplicarCarga } from "@/datos/cargas/aplicar";
import { cambiarEstadoDeCarga } from "@/datos/cargas/cambiar-estado";
import { contextoDeCarga } from "@/datos/cargas/contexto";
import { crearBorradorDeCarga } from "@/datos/cargas/borrador";
import { cargaInicial, cargaInicialFila, estadosDeCargaInicial, existencia, movimientoInventario, producto, transicionDeEstado, unidad } from "@/datos/esquema";
import { resumirCarga, validarFilas, type FilaLeida, type ReglasDeCarga } from "@/dominio/carga-validacion";
import { completarImei } from "@/dominio/imei";
import { conectarBasePrueba, crearEscenario, limpiarBase, type Escenario } from "../ayudas/base";

const { db, sql: conexion } = conectarBasePrueba();
let e: Escenario;

const reglasDeEquipos: ReglasDeCarga = {
  rastreo: "por_unidad",
  validacionDeIdentificador: "imei",
  campos: [{ clave: "marca", etiqueta: "Marca", obligatorio: true, opciones: null }],
  grados: ["Like New", "Bueno"],
  condiciones: { nuevo: { condicion: "nuevo", grado: null }, usado: { condicion: "usado", grado: null }, "like new": { condicion: "usado", grado: "Like New" } },
  umbralDeCantidadAlta: 1000,
};
const reglasDeAccesorios: ReglasDeCarga = { rastreo: "por_cantidad", validacionDeIdentificador: null, campos: [], grados: [], condiciones: {}, umbralDeCantidadAlta: 1000 };
const sucursales = [
  { codigo: "centro", nombre: "Sucursal Centro", variantes: ["Centro"] },
  { codigo: "norte", nombre: "Sucursal Norte", variantes: ["Norte"] },
];
const hojas = {
  Equipos: { categoriaCodigo: "equipos", reglas: reglasDeEquipos },
  Accesorios: { categoriaCodigo: "accesorios", reglas: reglasDeAccesorios },
};

const imei = (n: number) => completarImei(`3500000000${String(n).padStart(4, "0")}`);

function equipo(numero: number, sobre: Record<string, string> = {}): FilaLeida {
  return {
    hoja: "Equipos",
    numero,
    valores: { sku: "TEL-A15", producto: "Teléfono A15", marca: "Marca Uno", imei: imei(numero), condicion: "nuevo", sucursal: "Centro", costo: "410.00", precio: "589.00", ...sobre },
  };
}

function accesorio(numero: number, sobre: Record<string, string> = {}): FilaLeida {
  return { hoja: "Accesorios", numero, valores: { sku: "ACC-CARG", producto: "Cargador de 20 W", sucursal: "Norte", cantidad: "10", costo: "4.00", precio: "9.99", ...sobre } };
}

async function revisar(filas: readonly FilaLeida[]) {
  const validadas: ReturnType<typeof validarFilas>[number][] = [];
  for (const [hoja, definicion] of Object.entries(hojas)) {
    const deLaHoja = filas.filter((fila) => fila.hoja === hoja);
    const contexto = await contextoDeCarga(db, { reglas: definicion.reglas, sucursales, sucursalesAceptadas: new Map() }, deLaHoja);
    validadas.push(...validarFilas(deLaHoja, contexto));
  }
  return validadas;
}

async function borrador(filas: readonly FilaLeida[], huellas = { archivo: "archivo-1", contenido: "contenido-1" }) {
  const validadas = await revisar(filas);
  const resultado = await crearBorradorDeCarga(db, {
    nombreArchivo: "inventario.xlsx",
    huellaArchivo: huellas.archivo,
    huellaContenido: huellas.contenido,
    subidaPorId: e.usuarioId,
    filas: filas.map((fila, indice) => ({ hoja: fila.hoja, numero: fila.numero, valores: fila.valores, estado: validadas[indice]?.estado ?? "error", problemas: validadas[indice]?.problemas ?? [] })),
    resumen: resumirCarga(validadas),
  });
  if (!resultado.ok) throw new Error(`no se creó el borrador: ${resultado.motivo}`);
  return resultado.cargaId;
}

function aplicar(cargaId: string, sobre: { sucursalesConocidas?: typeof sucursales } = {}) {
  return aplicarCarga(db, { cargaId, usuarioId: e.usuarioId, hojas, sucursales: sobre.sucursalesConocidas ?? sucursales, sucursalesAceptadas: new Map() });
}

beforeEach(async () => {
  await limpiarBase(db);
  e = await crearEscenario(db);
  await db.delete(producto);
});
afterAll(async () => {
  await conexion.end();
});

async function cuenta(tabla: typeof unidad | typeof movimientoInventario | typeof producto | typeof existencia): Promise<number> {
  return (await db.select().from(tabla)).length;
}

describe("estados de la carga", () => {
  it("los estados del esquema son los de la máquina de estados", () => {
    expect([...estadosDeCargaInicial].sort()).toEqual(Object.keys(estadosDeCarga.transiciones).sort());
  });

  it("una carga aplicada no vuelve a borrador", async () => {
    const id = await borrador([equipo(2)]);
    expect((await cambiarEstadoDeCarga(db, { id, a: "aplicada", usuarioId: e.usuarioId })).ok).toBe(true);
    expect(await cambiarEstadoDeCarga(db, { id, a: "borrador", usuarioId: e.usuarioId })).toMatchObject({ ok: false });
    expect(await cambiarEstadoDeCarga(db, { id, a: "descartada", usuarioId: e.usuarioId })).toMatchObject({ ok: false });
  });

  it("un estado desconocido o una carga que no existe se rechazan", async () => {
    const id = await borrador([equipo(2)]);
    expect(await cambiarEstadoDeCarga(db, { id, a: "inventado", usuarioId: e.usuarioId })).toMatchObject({ ok: false, motivo: "transicion_no_permitida" });
    expect(await cambiarEstadoDeCarga(db, { id: "00000000-0000-4000-8000-000000000000", a: "aplicada", usuarioId: e.usuarioId })).toMatchObject({ ok: false, motivo: "no_encontrado" });
  });
});

describe("la base no deja dos cargas aplicadas iguales", () => {
  async function insertar(estado: string, huellaArchivo: string, huellaContenido: string) {
    await db.insert(cargaInicial).values({ nombreArchivo: "x.xlsx", huellaArchivo, huellaContenido, estado, subidaPorId: e.usuarioId });
  }

  it("dos borradores con las mismas huellas conviven", async () => {
    await insertar("borrador", "a", "c");
    await expect(insertar("borrador", "a", "c")).resolves.toBeUndefined();
  });

  it("dos aplicadas con la misma huella de archivo o de contenido chocan", async () => {
    await insertar("aplicada", "a", "c");
    await expect(insertar("aplicada", "a", "otro")).rejects.toThrow();
    await expect(insertar("aplicada", "otro", "c")).rejects.toThrow();
    await expect(insertar("aplicada", "otro", "otro")).resolves.toBeUndefined();
  });
});

describe("guardar el borrador", () => {
  it("guarda la carga y cada fila con su resultado y sus problemas", async () => {
    const id = await borrador([equipo(2), equipo(3, { imei: "" }), accesorio(2)]);
    const [carga] = await db.select().from(cargaInicial).where(eq(cargaInicial.id, id));
    expect(carga).toMatchObject({ estado: "borrador", nombreArchivo: "inventario.xlsx", subidaPorId: e.usuarioId, aplicadoEn: null });
    expect(carga?.resumen).toMatchObject({ leidas: 3, listas: 2, conError: 1 });
    const filas = await db.select().from(cargaInicialFila).where(eq(cargaInicialFila.cargaId, id));
    expect(filas.map((f) => [f.hoja, f.numero, f.resultado]).sort()).toEqual([["Accesorios", 2, "lista"], ["Equipos", 2, "lista"], ["Equipos", 3, "error"]]);
    expect(JSON.stringify(filas.find((f) => f.resultado === "error")?.problemas)).toContain("imei_vacio");
  });

  it("varios borradores del mismo archivo pueden convivir", async () => {
    await borrador([equipo(2)]);
    await borrador([equipo(2)]);
    expect(await db.select().from(cargaInicial)).toHaveLength(2);
  });

  it("no deja guardar un archivo ni un contenido que ya se aplicó", async () => {
    const id = await borrador([equipo(2)]);
    expect((await aplicar(id)).ok).toBe(true);
    const base = { nombreArchivo: "otra.xlsx", subidaPorId: e.usuarioId, filas: [], resumen: resumirCarga([]) };
    const mismoArchivo = await crearBorradorDeCarga(db, { ...base, huellaArchivo: "archivo-1", huellaContenido: "otro" });
    expect(mismoArchivo).toMatchObject({ ok: false, motivo: "ya_cargado", nombreArchivo: "inventario.xlsx" });
    const mismoContenido = await crearBorradorDeCarga(db, { ...base, huellaArchivo: "otro", huellaContenido: "contenido-1" });
    expect(mismoContenido).toMatchObject({ ok: false, motivo: "ya_cargado" });
  });
});

describe("aplicar la carga", () => {
  it("crea los productos, los equipos con su IMEI y grado, y las existencias de los accesorios", async () => {
    const filas = [
      equipo(2),
      equipo(3, { condicion: "Like New", sucursal: "Norte", costo: "300.00" }),
      accesorio(2),
      accesorio(3, { sucursal: "Centro", cantidad: "5", costo: "5.00" }),
    ];
    const id = await borrador(filas);
    const resultado = await aplicar(id);
    expect(resultado).toMatchObject({ ok: true });
    if (!resultado.ok) return;
    expect(resultado.resumen).toMatchObject({ entran: 4, productosCreados: 2, equipos: 2, porCantidad: 2 });

    const productos = await db.select().from(producto);
    expect(productos.map((p) => [p.sku, p.precioCentavos]).sort()).toEqual([["ACC-CARG", 999], ["TEL-A15", 58900]]);
    expect(productos.find((p) => p.sku === "TEL-A15")?.atributos).toEqual({ marca: "Marca Uno" });

    const unidades = await db.select().from(unidad);
    expect(unidades).toHaveLength(2);
    expect(unidades.find((u) => u.identificador === imei(3))).toMatchObject({ condicion: "usado", grado: "Like New", costoCentavos: 30000, estado: "disponible", sucursalId: e.norteId });
    expect(unidades.find((u) => u.identificador === imei(2))).toMatchObject({ condicion: "nuevo", grado: null, costoCentavos: 41000, sucursalId: e.centroId });

    const existencias = await db.select().from(existencia);
    expect(existencias.map((x) => [x.sucursalId === e.norteId ? "norte" : "centro", x.cantidad, x.reservada]).sort()).toEqual([["centro", 5, 0], ["norte", 10, 0]]);
    expect(productos.find((p) => p.sku === "ACC-CARG")?.costoPromedioCentavos).toBe(433);

    const movimientos = await db.select().from(movimientoInventario);
    expect(movimientos).toHaveLength(4);
    expect(movimientos.every((m) => m.tipo === "entrada" && m.cargaId === id)).toBe(true);
  });

  it("deja cada fila ligada a lo que creó, y la carga aplicada con su historial", async () => {
    const id = await borrador([equipo(2), accesorio(2)]);
    await aplicar(id);
    const filas = await db.select().from(cargaInicialFila).where(eq(cargaInicialFila.cargaId, id));
    expect(filas.find((f) => f.hoja === "Equipos")?.unidadId).not.toBeNull();
    expect(filas.every((f) => f.movimientoId !== null)).toBe(true);
    const [carga] = await db.select().from(cargaInicial).where(eq(cargaInicial.id, id));
    expect(carga?.estado).toBe("aplicada");
    expect(carga?.aplicadoEn).not.toBeNull();
    const historial = await db.select().from(transicionDeEstado).where(and(eq(transicionDeEstado.entidad, "carga"), eq(transicionDeEstado.entidadId, id)));
    expect(historial.map((h) => [h.de, h.a, h.usuarioId])).toEqual([["borrador", "aplicada", e.usuarioId]]);
  });

  it("guarda las filas buenas y deja fuera las malas, sin perderlas", async () => {
    const id = await borrador([equipo(2), equipo(3, { imei: "" }), equipo(4, { costo: "4,900" })]);
    const resultado = await aplicar(id);
    expect(resultado).toMatchObject({ ok: true });
    expect(await cuenta(unidad)).toBe(1);
    const filas = await db.select().from(cargaInicialFila).where(eq(cargaInicialFila.cargaId, id));
    expect(filas).toHaveLength(3);
    expect(filas.filter((f) => f.resultado === "error")).toHaveLength(2);
  });

  it("aplicar dos veces la misma carga no duplica nada", async () => {
    const id = await borrador([equipo(2), accesorio(2)]);
    expect((await aplicar(id)).ok).toBe(true);
    expect(await aplicar(id)).toMatchObject({ ok: false, motivo: "ya_aplicada" });
    expect(await cuenta(unidad)).toBe(1);
    expect(await cuenta(movimientoInventario)).toBe(2);
    expect((await db.select().from(existencia))[0]?.cantidad).toBe(10);
  });

  it("dos confirmaciones a la vez aplican una sola", async () => {
    const id = await borrador([equipo(2), equipo(3), accesorio(2)]);
    const resultados = await Promise.all([aplicar(id), aplicar(id), aplicar(id)]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.flatMap((r) => (r.ok ? [] : [r.motivo]))).toEqual(["ya_aplicada", "ya_aplicada"]);
    expect(await cuenta(unidad)).toBe(2);
    expect(await cuenta(movimientoInventario)).toBe(3);
  });

  it("un IMEI registrado entre la revisión y la confirmación detiene la carga y se vuelve a revisar", async () => {
    const id = await borrador([equipo(2), equipo(3)]);
    const [producto2] = await db.insert(producto).values({ categoriaId: e.categoriaEquiposId, sku: "OTRO", nombre: "Otro", precioCentavos: 100 }).returning({ id: producto.id });
    await db.insert(unidad).values({ productoId: producto2?.id ?? "", sucursalId: e.centroId, identificador: imei(3), condicion: "nuevo", costoCentavos: 1 });
    const resultado = await aplicar(id);
    expect(resultado).toMatchObject({ ok: false, motivo: "la_revision_cambio" });
    expect(await cuenta(unidad)).toBe(1);
    expect(await cuenta(movimientoInventario)).toBe(0);
    const [carga] = await db.select().from(cargaInicial).where(eq(cargaInicial.id, id));
    expect(carga?.estado).toBe("borrador");
    const filas = await db.select().from(cargaInicialFila).where(eq(cargaInicialFila.cargaId, id));
    const afectada = filas.find((f) => f.numero === 3);
    expect(afectada?.resultado).toBe("error");
    expect(JSON.stringify(afectada?.problemas)).toContain("imei_ya_existe");
  });

  it("si algo falla a mitad del lote no queda nada a medias", async () => {
    const filas = [equipo(2), equipo(3), accesorio(2, { sucursal: "Fantasma" })];
    const conFantasma = [...sucursales, { codigo: "fantasma", nombre: "Fantasma", variantes: [] }];
    const validadas = await (async () => {
      const equipos = filas.filter((f) => f.hoja === "Equipos");
      const accesorios = filas.filter((f) => f.hoja === "Accesorios");
      return [
        ...validarFilas(equipos, await contextoDeCarga(db, { reglas: reglasDeEquipos, sucursales: conFantasma, sucursalesAceptadas: new Map() }, equipos)),
        ...validarFilas(accesorios, await contextoDeCarga(db, { reglas: reglasDeAccesorios, sucursales: conFantasma, sucursalesAceptadas: new Map() }, accesorios)),
      ];
    })();
    const creado = await crearBorradorDeCarga(db, {
      nombreArchivo: "x.xlsx",
      huellaArchivo: "f",
      huellaContenido: "c",
      subidaPorId: e.usuarioId,
      filas: filas.map((fila, i) => ({ hoja: fila.hoja, numero: fila.numero, valores: fila.valores, estado: validadas[i]?.estado ?? "error", problemas: validadas[i]?.problemas ?? [] })),
      resumen: resumirCarga(validadas),
    });
    if (!creado.ok) throw new Error("no se creó");
    await expect(aplicar(creado.cargaId, { sucursalesConocidas: conFantasma })).rejects.toThrow();
    expect(await cuenta(unidad)).toBe(0);
    expect(await cuenta(movimientoInventario)).toBe(0);
    expect(await cuenta(producto)).toBe(0);
    expect((await db.select().from(cargaInicial).where(eq(cargaInicial.id, creado.cargaId)))[0]?.estado).toBe("borrador");
  });

  it("un producto que ya existe no se crea otra vez ni cambia su precio", async () => {
    await db.insert(producto).values({ categoriaId: e.categoriaEquiposId, sku: "TEL-A15", nombre: "Teléfono A15", precioCentavos: 60000 });
    const id = await borrador([equipo(2)]);
    const resultado = await aplicar(id);
    expect(resultado).toMatchObject({ ok: true });
    const productos = await db.select().from(producto);
    expect(productos).toHaveLength(1);
    expect(productos[0]?.precioCentavos).toBe(60000);
    expect(await cuenta(unidad)).toBe(1);
  });

  it("una carga que no existe se rechaza", async () => {
    expect(await aplicar("00000000-0000-4000-8000-000000000000")).toMatchObject({ ok: false, motivo: "no_encontrado" });
  });

  it("subir el mismo contenido otra vez no deja filas nuevas", async () => {
    const filas = [equipo(2), accesorio(2)];
    const primero = await borrador(filas);
    await aplicar(primero);
    const segundo = await crearBorradorDeCarga(db, {
      nombreArchivo: "corregido.xlsx",
      huellaArchivo: "distinto",
      huellaContenido: "contenido-1",
      subidaPorId: e.usuarioId,
      filas: [],
      resumen: resumirCarga([]),
    });
    expect(segundo).toMatchObject({ ok: false, motivo: "ya_cargado" });
    expect(await cuenta(unidad)).toBe(1);
  });
});
