import { describe, expect, it } from "vitest";
import { bloqueoDeAvance, estadoInicialDelAsistente, reducirAsistente, type EstadoDelAsistente, type LecturaDelArchivo } from "@/dominio/carga-asistente";

function hoja(nombre: string, estado: LecturaDelArchivo["hojas"][number]["estado"] = "lista", categoria: string | null = "equipos", omitida = false) {
  return { nombre, estado, categoria, omitida };
}

function lectura(hojas: LecturaDelArchivo["hojas"], yaCargado: LecturaDelArchivo["yaCargado"] = null): LecturaDelArchivo {
  return { nombreArchivo: "inventario.xlsx", yaCargado, hojas };
}

function enColumnas(hojas: LecturaDelArchivo["hojas"]): EstadoDelAsistente {
  return reducirAsistente(estadoInicialDelAsistente, { tipo: "archivo_leido", lectura: lectura(hojas) });
}

function enRevision(entran: number): EstadoDelAsistente {
  const estado = reducirAsistente(enColumnas([hoja("Equipos")]), { tipo: "continuar" });
  return reducirAsistente(estado, { tipo: "revision_lista", revision: { cargaId: "c1", entran, porConfirmar: 0 } });
}

describe("paso 1 · archivo", () => {
  it("empieza en el paso del archivo y sin lectura", () => {
    expect(estadoInicialDelAsistente).toMatchObject({ paso: "archivo", lectura: null, revision: null, confirmando: false });
  });

  it("un archivo leído pasa a las columnas", () => {
    expect(enColumnas([hoja("Equipos")]).paso).toBe("columnas");
  });

  it("un archivo ya cargado bloquea el paso 1 y se queda con su aviso", () => {
    const estado = reducirAsistente(estadoInicialDelAsistente, { tipo: "archivo_leido", lectura: lectura([hoja("Equipos")], { nombreArchivo: "viejo.xlsx", aplicadoEn: null }) });
    expect(estado.paso).toBe("archivo");
    expect(estado.lectura?.yaCargado).toEqual({ nombreArchivo: "viejo.xlsx", aplicadoEn: null });
    expect(bloqueoDeAvance(estado)).toBe("ya_cargado");
    expect(reducirAsistente(estado, { tipo: "continuar" }).paso).toBe("archivo");
  });

  it("sin lectura no hay a dónde seguir", () => {
    expect(bloqueoDeAvance(estadoInicialDelAsistente)).toBe("sin_lectura");
  });
});

describe("paso 2 · columnas y hojas", () => {
  it("con todas las hojas listas se puede continuar", () => {
    const estado = enColumnas([hoja("Equipos"), hoja("Accesorios", "lista", "accesorios")]);
    expect(bloqueoDeAvance(estado)).toBeNull();
    expect(reducirAsistente(estado, { tipo: "continuar" }).paso).toBe("revision");
  });

  it("una hoja sin categoría bloquea, a menos que se omita", () => {
    const sinCategoria = enColumnas([hoja("Equipos"), hoja("Notas", "sin_categoria", null)]);
    expect(bloqueoDeAvance(sinCategoria)).toBe("hoja_sin_categoria");
    expect(reducirAsistente(sinCategoria, { tipo: "continuar" }).paso).toBe("columnas");
    const omitida = enColumnas([hoja("Equipos"), hoja("Notas", "sin_categoria", null, true)]);
    expect(bloqueoDeAvance(omitida)).toBeNull();
  });

  it("no deja pasar si faltan columnas obligatorias o encabezados", () => {
    expect(bloqueoDeAvance(enColumnas([hoja("Equipos", "faltan_columnas")]))).toBe("hoja_sin_columnas");
    expect(bloqueoDeAvance(enColumnas([hoja("Equipos", "sin_encabezados")]))).toBe("hoja_sin_columnas");
  });

  it("una hoja omitida no bloquea aunque le falten columnas", () => {
    expect(bloqueoDeAvance(enColumnas([hoja("Equipos"), hoja("Notas", "faltan_columnas", "equipos", true)]))).toBeNull();
  });

  it("sin ninguna hoja con filas no hay nada que revisar", () => {
    expect(bloqueoDeAvance(enColumnas([hoja("Equipos", "sin_filas")]))).toBe("sin_hojas_listas");
    expect(bloqueoDeAvance(enColumnas([hoja("Equipos", "lista", "equipos", true)]))).toBe("sin_hojas_listas");
  });

  it("una hoja sin filas junto a otra con filas no estorba", () => {
    expect(bloqueoDeAvance(enColumnas([hoja("Equipos"), hoja("Accesorios", "sin_filas", "accesorios")]))).toBeNull();
  });

  it("cambiar una categoría o una columna vuelve a leer y reemplaza la lectura sin salir del paso", () => {
    const estado = enColumnas([hoja("Equipos", "faltan_columnas")]);
    const corregido = reducirAsistente(estado, { tipo: "archivo_leido", lectura: lectura([hoja("Equipos")]) });
    expect(corregido.paso).toBe("columnas");
    expect(bloqueoDeAvance(corregido)).toBeNull();
  });

  it("volver regresa al archivo y suelta la lectura", () => {
    const estado = reducirAsistente(enColumnas([hoja("Equipos")]), { tipo: "volver" });
    expect(estado).toMatchObject({ paso: "archivo", lectura: null });
  });
});

describe("paso 3 · revisión", () => {
  it("con filas que entran se puede confirmar", () => {
    const estado = enRevision(3);
    expect(estado.paso).toBe("revision");
    expect(bloqueoDeAvance(estado)).toBeNull();
    expect(reducirAsistente(estado, { tipo: "confirmar" }).confirmando).toBe(true);
  });

  it("no se confirma con 0 filas que entren", () => {
    const estado = enRevision(0);
    expect(bloqueoDeAvance(estado)).toBe("sin_filas_que_entren");
    expect(reducirAsistente(estado, { tipo: "confirmar" }).confirmando).toBe(false);
  });

  it("un segundo clic mientras confirma no hace nada y no se puede volver", () => {
    const confirmando = reducirAsistente(enRevision(3), { tipo: "confirmar" });
    expect(bloqueoDeAvance(confirmando)).toBe("confirmando");
    expect(reducirAsistente(confirmando, { tipo: "confirmar" })).toBe(confirmando);
    expect(reducirAsistente(confirmando, { tipo: "volver" })).toBe(confirmando);
  });

  it("aceptar sucursales actualiza cuántas entran sin salir del paso", () => {
    const estado = reducirAsistente(enRevision(1), { tipo: "revision_lista", revision: { cargaId: "c1", entran: 3, porConfirmar: 0 } });
    expect(estado.paso).toBe("revision");
    expect(estado.revision?.entran).toBe(3);
  });

  it("volver a las columnas deja corregir y suelta la revisión", () => {
    expect(reducirAsistente(enRevision(3), { tipo: "volver" })).toMatchObject({ paso: "columnas", revision: null });
  });

  it("si la confirmación falla se puede volver a intentar", () => {
    const fallida = reducirAsistente(reducirAsistente(enRevision(3), { tipo: "confirmar" }), { tipo: "confirmacion_fallida" });
    expect(fallida).toMatchObject({ paso: "revision", confirmando: false });
  });
});

describe("paso 4 · resultado", () => {
  it("confirmada la carga se pasa al resultado y ya no se vuelve", () => {
    const resultado = reducirAsistente(reducirAsistente(enRevision(3), { tipo: "confirmar" }), { tipo: "confirmada" });
    expect(resultado).toMatchObject({ paso: "resultado", confirmando: false });
    expect(reducirAsistente(resultado, { tipo: "volver" })).toBe(resultado);
    expect(reducirAsistente(resultado, { tipo: "confirmar" })).toBe(resultado);
  });

  it("empezar de nuevo reinicia todo", () => {
    const resultado = reducirAsistente(reducirAsistente(enRevision(3), { tipo: "confirmar" }), { tipo: "confirmada" });
    expect(reducirAsistente(resultado, { tipo: "reiniciar" })).toEqual(estadoInicialDelAsistente);
  });
});

describe("eventos fuera de lugar", () => {
  it("una revisión que llega fuera del paso de revisión se ignora", () => {
    const estado = enColumnas([hoja("Equipos")]);
    expect(reducirAsistente(estado, { tipo: "revision_lista", revision: { cargaId: "c1", entran: 2, porConfirmar: 0 } })).toBe(estado);
  });
});
