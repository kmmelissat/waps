import { count } from "drizzle-orm";
import writeExcelFile from "write-excel-file/node";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";
import { comercio, unidad } from "@/datos/esquema";
import { completarImei } from "@/dominio/imei";
import type { SesionUsuario } from "@/servidor/auth";
import { conectarBasePrueba, crearEscenario, limpiarBase } from "../ayudas/base";

const sesion = vi.hoisted(() => ({ actual: null as SesionUsuario | null }));

vi.mock("@/servidor/sesion", () => ({ sesionActual: () => Promise.resolve(sesion.actual) }));
vi.mock("@/servidor/auth", () => ({ signIn: vi.fn(), signOut: vi.fn(), auth: vi.fn(), handlers: {} }));

const { leerArchivoDeCarga, previsualizarCarga, confirmarCarga } = await import("@/servidor/acciones/carga");
const { db, sql: conexion } = conectarBasePrueba();

const filasDelArchivo = 5000;
const presupuestoPorEtapaMs = 15_000;

beforeEach(async () => {
  await limpiarBase(db);
  const e = await crearEscenario(db);
  const configuracion = esquemaConfiguracionComercio.parse({
    ...configuracionTiendaCelulares,
    sucursales: [
      { codigo: "centro", nombre: "Centro" },
      { codigo: "norte", nombre: "Norte" },
    ],
    categorias: [
      {
        codigo: "equipos",
        nombre: "Equipos",
        rastreo: "por_unidad",
        identificador: { etiqueta: "IMEI", validacion: "imei" },
        campos: [{ clave: "marca", etiqueta: "Marca", tipo: "texto", obligatorio: true, unico: false }],
      },
    ],
    carga: {},
  });
  await db.delete(comercio);
  await db.insert(comercio).values({ nombre: configuracion.nombre, moneda: configuracion.moneda, localidad: configuracion.localidad, zonaHoraria: configuracion.zonaHoraria, configuracion });
  sesion.actual = { id: e.usuarioId, nombre: "D", rol: "dueno", sucursalesIds: [] };
});
afterAll(async () => {
  await conexion.end();
});

async function libroDeCincoMilFilas(): Promise<Uint8Array<ArrayBuffer>> {
  const texto = (valor: string) => ({ value: valor, type: String });
  const encabezados = ["SKU", "Producto", "IMEI", "Condición", "Sucursal", "Costo", "Precio", "Marca"].map(texto);
  const filas = Array.from({ length: filasDelArchivo }, (_, indice) => {
    const producto = indice % 50;
    return [`TEL-${producto}`, `Teléfono ${producto}`, completarImei(String(35_000_000_000_000 + indice).slice(0, 14)), "nuevo", indice % 2 === 0 ? "Centro" : "Norte", "410.00", "589.00", "Marca Uno"].map(texto);
  });
  return new Uint8Array(await writeExcelFile([{ sheet: "Equipos", data: [encabezados, ...filas] }]).toArrayBuffer());
}

function formulario(bytes: Uint8Array<ArrayBuffer>, conElecciones: boolean): FormData {
  const datos = new FormData();
  datos.append("archivo", new File([bytes], "cinco-mil.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  if (conElecciones) {
    datos.append("elecciones", JSON.stringify([{ hoja: "Equipos", categoria: "equipos" }]));
  }
  return datos;
}

async function medir<T>(etapa: string, accion: () => Promise<T>): Promise<{ readonly resultado: T; readonly ms: number }> {
  const inicio = performance.now();
  const resultado = await accion();
  const ms = Math.round(performance.now() - inicio);
  console.log(`carga de ${filasDelArchivo} filas · ${etapa}: ${ms} ms`);
  return { resultado, ms };
}

describe("una carga de 5 000 filas", () => {
  it("se lee, se revisa y se guarda completa, y cada etapa cabe en el presupuesto", { timeout: 300_000 }, async () => {
    const bytes = await libroDeCincoMilFilas();

    const lectura = await medir("leer el archivo", () => leerArchivoDeCarga(formulario(bytes, false)));
    expect(lectura.resultado.ok).toBe(true);

    const revision = await medir("revisar", () => previsualizarCarga(formulario(bytes, true)));
    expect(revision.resultado.ok).toBe(true);
    if (!revision.resultado.ok) return;
    expect(revision.resultado.datos.resumen.entran).toBe(filasDelArchivo);

    const guardado = await medir("guardar", () => confirmarCarga({ cargaId: revision.resultado.ok ? revision.resultado.datos.cargaId : "" }));
    expect(guardado.resultado.ok).toBe(true);
    const [guardadas] = await db.select({ total: count() }).from(unidad);
    expect(guardadas?.total).toBe(filasDelArchivo);

    for (const etapa of [lectura, revision, guardado]) {
      expect(etapa.ms).toBeLessThan(presupuestoPorEtapaMs);
    }
  });
});
