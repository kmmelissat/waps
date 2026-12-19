import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buscarSucursal } from "@/dominio/carga-sucursales";
import {
  contenidoCanonico,
  resumirCarga,
  validarFilas,
  type ContextoDeCarga,
  type FilaLeida,
  type FilaValidada,
  type ReglasDeCarga,
} from "@/dominio/carga-validacion";
import { completarImei } from "@/dominio/imei";

const imei = (n: number): string => completarImei(`3500000000${String(n).padStart(4, "0")}`);

const reglasDeEquipos: ReglasDeCarga = {
  rastreo: "por_unidad",
  validacionDeIdentificador: "imei",
  campos: [
    { clave: "marca", etiqueta: "Marca", obligatorio: true, opciones: null },
    { clave: "almacenamiento", etiqueta: "Almacenamiento", obligatorio: true, opciones: ["64 GB", "128 GB", "256 GB"] },
    { clave: "color", etiqueta: "Color", obligatorio: true, opciones: null },
  ],
  grados: ["Like New", "Bueno", "Aceptable"],
  condiciones: {
    nuevo: { condicion: "nuevo", grado: null },
    usado: { condicion: "usado", grado: null },
    "like new": { condicion: "usado", grado: "Like New" },
  },
  umbralDeCantidadAlta: 1000,
};

const reglasDeAccesorios: ReglasDeCarga = {
  rastreo: "por_cantidad",
  validacionDeIdentificador: null,
  campos: [],
  grados: [],
  condiciones: {},
  umbralDeCantidadAlta: 1000,
};

const sucursales = [
  { codigo: "centro", nombre: "Centro", variantes: [] },
  { codigo: "norte", nombre: "Norte", variantes: [] },
];

function contexto(sobre: Partial<ContextoDeCarga> = {}): ContextoDeCarga {
  return {
    reglas: reglasDeEquipos,
    sucursales,
    identificadoresExistentes: new Set(),
    productosExistentes: new Map(),
    existencias: new Map(),
    sucursalesAceptadas: new Map(),
    ...sobre,
  };
}

let siguiente = 2;
function equipo(sobre: Record<string, string> = {}): FilaLeida {
  const numero = siguiente;
  siguiente += 1;
  return {
    hoja: "Equipos",
    numero,
    valores: {
      sku: "TEL-A15-128-NEG",
      producto: "Teléfono A15 128 GB Negro",
      marca: "Marca Uno",
      almacenamiento: "128 GB",
      color: "Negro",
      imei: imei(numero),
      condicion: "nuevo",
      sucursal: "Centro",
      costo: "410.00",
      precio: "589.00",
      ...sobre,
    },
  };
}

function accesorio(sobre: Record<string, string> = {}): FilaLeida {
  const numero = siguiente;
  siguiente += 1;
  return {
    hoja: "Accesorios",
    numero,
    valores: { sku: "ACC-CARG-20W", producto: "Cargador de 20 W", sucursal: "Centro", cantidad: "25", costo: "4.50", precio: "9.99", ...sobre },
  };
}

function una(fila: FilaLeida, sobre: Partial<ContextoDeCarga> = {}): FilaValidada {
  const [validada] = validarFilas([fila], contexto(sobre));
  if (validada === undefined) throw new Error("no devolvió la fila");
  return validada;
}

function codigos(fila: FilaValidada): string[] {
  return fila.problemas.map((problema) => problema.codigo);
}

describe("equipos: IMEI", () => {
  it("una fila completa y correcta queda lista y con sus datos", () => {
    const resultado = una(equipo());
    expect(resultado.estado).toBe("lista");
    expect(resultado.problemas.filter((p) => p.nivel !== "info")).toEqual([]);
    expect(resultado.datos).toMatchObject({ sku: "TEL-A15-128-NEG", costoCentavos: 41000, precioCentavos: 58900, sucursal: "centro", cantidad: 1, condicion: "nuevo" });
  });

  it("sin IMEI es error", () => {
    expect(codigos(una(equipo({ imei: "" })))).toContain("imei_vacio");
  });

  it("con 14 dígitos es error de formato y el mensaje dice cuántos tiene", () => {
    const resultado = una(equipo({ imei: "35000000000011" }));
    expect(codigos(resultado)).toContain("imei_formato");
    expect(resultado.problemas.find((p) => p.codigo === "imei_formato")?.mensaje).toContain("14 dígitos");
  });

  it.each(["3.5E+14", "35000000000011a", "'350000000000113"])("%j es error de formato", (texto) => {
    expect(codigos(una(equipo({ imei: texto })))).toContain("imei_formato");
  });

  it("acepta espacios y guiones y los quita", () => {
    const bueno = imei(77);
    const conSeparadores = `${bueno.slice(0, 6)} ${bueno.slice(6, 12)}-${bueno.slice(12)}`;
    expect(una(equipo({ imei: conSeparadores })).datos?.identificador).toBe(bueno);
  });

  it("con 15 dígitos pero sin pasar la prueba de control es error", () => {
    const bueno = imei(5);
    const malo = `${bueno.slice(0, 14)}${(Number(bueno.at(14)) + 1) % 10}`;
    expect(codigos(una(equipo({ imei: malo })))).toContain("imei_digito_control");
  });

  it("varios IMEI en una celda es error", () => {
    expect(codigos(una(equipo({ imei: `${imei(1)} / ${imei(2)}` })))).toContain("imei_multiple");
  });

  it("un IMEI que ya está en el inventario es error", () => {
    const fila = equipo();
    expect(codigos(una(fila, { identificadoresExistentes: new Set([fila.valores.imei ?? ""]) }))).toContain("imei_ya_existe");
  });

  it("un equipo con cantidad distinta de 1 es error", () => {
    expect(codigos(una(equipo({ cantidad: "2" })))).toContain("imei_con_cantidad");
    expect(codigos(una(equipo({ cantidad: "1" })))).not.toContain("imei_con_cantidad");
  });

  it("un IMEI repetido en el archivo marca todas las filas del grupo", () => {
    const repetido = imei(900);
    const a = equipo({ imei: repetido });
    const b = equipo({ imei: repetido, sucursal: "Norte" });
    const c = equipo();
    const resultado = validarFilas([a, b, c], contexto());
    expect(resultado.map((fila) => codigos(fila).includes("imei_repetido_archivo"))).toEqual([true, true, false]);
    expect(resultado[0]?.problemas.find((p) => p.codigo === "imei_repetido_archivo")?.mensaje).toContain(String(b.numero));
  });

  it("con validación libre solo exige que no esté vacío", () => {
    const libre = contexto({ reglas: { ...reglasDeEquipos, validacionDeIdentificador: "libre" } });
    const [resultado] = validarFilas([equipo({ imei: "ABC-1" })], libre);
    expect(resultado?.estado).toBe("lista");
    const [vacio] = validarFilas([equipo({ imei: "" })], libre);
    expect(vacio && codigos(vacio)).toContain("imei_vacio");
  });
});

describe("equipos: condición y grado", () => {
  it("«Like New» se lee como usado con grado y avisa en info", () => {
    const resultado = una(equipo({ condicion: "Like New" }));
    expect(resultado.datos).toMatchObject({ condicion: "usado", grado: "Like New" });
    expect(resultado.problemas.find((p) => p.codigo === "condicion_como_grado")?.nivel).toBe("info");
    expect(resultado.estado).toBe("lista");
  });

  it("un usado sin grado es error", () => {
    expect(codigos(una(equipo({ condicion: "usado" })))).toContain("grado_faltante");
  });

  it("un usado con un grado válido queda listo, sin importar mayúsculas ni tildes", () => {
    expect(una(equipo({ condicion: "usado", grado: "bueno" })).datos?.grado).toBe("Bueno");
  });

  it("un grado fuera de la lista es error", () => {
    expect(codigos(una(equipo({ condicion: "usado", grado: "Excelente" })))).toContain("grado_invalido");
  });

  it("un nuevo con grado avisa y lo ignora", () => {
    const resultado = una(equipo({ grado: "Bueno" }));
    expect(codigos(resultado)).toContain("grado_en_nuevo");
    expect(resultado.estado).toBe("aviso");
    expect(resultado.datos?.grado).toBeNull();
  });

  it("una condición desconocida es error", () => {
    expect(codigos(una(equipo({ condicion: "refabricado" })))).toContain("condicion_desconocida");
  });
});

describe("campos del producto", () => {
  it("falta un campo obligatorio", () => {
    expect(codigos(una(equipo({ color: "" })))).toContain("campo_obligatorio");
  });

  it("un valor fuera de la lista es error", () => {
    expect(codigos(una(equipo({ almacenamiento: "512 GB" })))).toContain("campo_opcion_invalida");
  });

  it("si solo difiere de forma, propone la opción exacta", () => {
    const resultado = una(equipo({ almacenamiento: "128GB" }));
    expect(codigos(resultado)).toContain("campo_opcion_invalida");
    expect(resultado.problemas.find((p) => p.codigo === "campo_opcion_invalida")?.mensaje).toContain("128 GB");
  });
});

describe("producto y precio", () => {
  it("sin SKU propone uno a partir del nombre y avisa", () => {
    const resultado = una(equipo({ sku: "" }));
    expect(codigos(resultado)).toContain("producto_sin_sku");
    expect(resultado.datos).toMatchObject({ sku: "TELEFONO-A15-128-GB-NEGRO", skuPropuesto: true });
  });

  it("sin SKU ni nombre es error", () => {
    expect(codigos(una(equipo({ sku: "", producto: "" })))).toContain("producto_vacio");
  });

  it("un producto que no está en el catálogo se crea y necesita precio", () => {
    expect(codigos(una(equipo()))).toContain("producto_nuevo");
    expect(una(equipo()).datos?.productoNuevo).toBe(true);
    expect(codigos(una(equipo({ precio: "" })))).toContain("producto_nuevo_sin_precio");
  });

  it("un producto que ya existe no pide precio y avisa si el precio es otro", () => {
    const existentes = new Map([["TEL-A15-128-NEG", { nombre: "Teléfono A15 128 GB Negro", precioCentavos: 59900 }]]);
    const sinPrecio = una(equipo({ precio: "" }), { productosExistentes: existentes });
    expect(sinPrecio.estado).toBe("lista");
    expect(sinPrecio.datos?.productoNuevo).toBe(false);
    const distinto = una(equipo({ precio: "589.00" }), { productosExistentes: existentes });
    expect(codigos(distinto)).toContain("producto_precio_distinto");
    expect(distinto.estado).toBe("aviso");
  });

  it("un precio que no se entiende es error", () => {
    expect(codigos(una(equipo({ precio: "mucho" })))).toContain("precio_invalido");
  });

  it("el mismo SKU con otro nombre en dos filas marca las dos como error", () => {
    const a = equipo();
    const b = equipo({ producto: "Telefono A15 256 GB Negro" });
    const resultado = validarFilas([a, b], contexto());
    expect(resultado.every((fila) => codigos(fila).includes("producto_duplicado_sku"))).toBe(true);
  });

  it("el mismo SKU escrito con espacios distintos no es duplicado", () => {
    const a = equipo();
    const b = equipo({ producto: "Teléfono A15 128GB negro" });
    const resultado = validarFilas([a, b], contexto());
    expect(resultado.some((fila) => codigos(fila).includes("producto_duplicado_sku"))).toBe(false);
  });

  it("dos SKU distintos con el mismo nombre y campos se avisan como parecidos", () => {
    const a = equipo({ sku: "TEL-1" });
    const b = equipo({ sku: "TEL-2", producto: "TELEFONO A15 128GB negro" });
    const resultado = validarFilas([a, b], contexto());
    expect(resultado.every((fila) => codigos(fila).includes("producto_parecido"))).toBe(true);
    expect(resultado.every((fila) => fila.estado === "aviso")).toBe(true);
  });
});

describe("sucursales", () => {
  it("vacía, desconocida y ambigua son errores", () => {
    expect(codigos(una(equipo({ sucursal: "" })))).toContain("sucursal_vacia");
    expect(codigos(una(equipo({ sucursal: "Bodega de Marte" })))).toContain("sucursal_desconocida");
    const ramblas = [
      { codigo: "a", nombre: "Las Ramblas Santa Tecla", variantes: [] },
      { codigo: "b", nombre: "Las Ramblas Santa Ana", variantes: [] },
    ];
    const ambigua = una(equipo({ sucursal: "Las Ramblas" }), { sucursales: ramblas });
    expect(codigos(ambigua)).toContain("sucursal_ambigua");
    expect(ambigua.problemas.find((p) => p.codigo === "sucursal_ambigua")?.mensaje).toContain("Las Ramblas Santa Tecla o Las Ramblas Santa Ana");
  });

  it("una variante se acepta con info", () => {
    const resultado = una(equipo({ sucursal: "centro" }));
    expect(resultado.problemas.find((p) => p.codigo === "sucursal_variante")?.nivel).toBe("info");
    expect(resultado.estado).toBe("lista");
  });

  it("una sugerencia no entra hasta que el dueño la acepte", () => {
    const sinAceptar = una(equipo({ sucursal: "Nrte" }));
    expect(sinAceptar.estado).toBe("por_confirmar");
    expect(codigos(sinAceptar)).toContain("sucursal_sugerida");
    expect(sinAceptar.datos).toBeNull();
    const aceptada = una(equipo({ sucursal: "Nrte" }), { sucursalesAceptadas: new Map([["nrte", "norte"]]) });
    expect(aceptada.estado).toBe("lista");
    expect(aceptada.datos?.sucursal).toBe("norte");
  });

  it("coincide con lo que reconoce buscarSucursal", () => {
    expect(buscarSucursal("Nrte", sucursales).tipo).toBe("sugerida");
  });
});

describe("costos y cantidades", () => {
  it("un costo que no se entiende es error y dice cómo escribirlo", () => {
    const ambiguo = una(equipo({ costo: "4,900" }));
    expect(codigos(ambiguo)).toContain("costo_invalido");
    expect(ambiguo.problemas.find((p) => p.codigo === "costo_invalido")?.mensaje).toContain("dos decimales");
    expect(codigos(una(equipo({ costo: "-5" })))).toContain("costo_invalido");
    expect(codigos(una(equipo({ costo: "" })))).toContain("costo_invalido");
  });

  it("un costo en cero avisa", () => {
    const resultado = una(equipo({ costo: "0.00" }));
    expect(codigos(resultado)).toContain("costo_cero");
    expect(resultado.estado).toBe("aviso");
  });

  it("un costo mayor que el precio avisa", () => {
    expect(codigos(una(equipo({ costo: "600.00", precio: "589.00" })))).toContain("costo_mayor_que_precio");
  });

  it("un costo muy lejos de los otros del mismo producto avisa", () => {
    const filas = [equipo(), equipo(), equipo(), equipo({ costo: "4100.00" })];
    const resultado = validarFilas(filas, contexto());
    expect(resultado.map((fila) => codigos(fila).includes("costo_atipico"))).toEqual([false, false, false, true]);
  });

  it("costos distintos para el mismo producto es info", () => {
    const resultado = validarFilas([equipo({ costo: "410.00" }), equipo({ costo: "420.00" })], contexto());
    expect(resultado.every((fila) => codigos(fila).includes("costo_mixto_por_unidad"))).toBe(true);
    expect(resultado.every((fila) => fila.estado === "lista")).toBe(true);
  });
});

describe("accesorios", () => {
  const ctx = (sobre: Partial<ContextoDeCarga> = {}) => ({ reglas: reglasDeAccesorios, ...sobre });

  it("una fila correcta queda lista", () => {
    const resultado = una(accesorio(), ctx());
    expect(resultado.estado).toBe("lista");
    expect(resultado.datos).toMatchObject({ cantidad: 25, costoCentavos: 450, identificador: null });
  });

  it.each([
    ["12.5", "cantidad_invalida"],
    ["varios", "cantidad_invalida"],
    ["", "cantidad_invalida"],
    ["0", "cantidad_no_positiva"],
    ["-4", "cantidad_no_positiva"],
  ])("la cantidad %j da %s", (cantidad, codigo) => {
    expect(codigos(una(accesorio({ cantidad }), ctx()))).toContain(codigo);
  });

  it("una cantidad muy alta avisa", () => {
    const resultado = una(accesorio({ cantidad: "5000" }), ctx());
    expect(codigos(resultado)).toContain("cantidad_alta");
    expect(resultado.estado).toBe("aviso");
  });

  it("si ya hay existencias en esa sucursal es error y no suma", () => {
    const resultado = una(accesorio(), ctx({ existencias: new Map([["ACC-CARG-20W|centro", 12]]) }));
    expect(codigos(resultado)).toContain("ya_hay_existencias");
    expect(resultado.problemas.find((p) => p.codigo === "ya_hay_existencias")?.mensaje).toContain("12");
  });
});

describe("filas que se ignoran y contenido sospechoso", () => {
  it("una fila de total se ignora", () => {
    const resultado = una(accesorio({ sku: "TOTAL", producto: "", sucursal: "", cantidad: "77", costo: "", precio: "" }), { reglas: reglasDeAccesorios });
    expect(resultado.estado).toBe("ignorada");
    expect(codigos(resultado)).toContain("fila_de_total");
  });

  it("una fila completamente vacía se ignora", () => {
    expect(una({ hoja: "H", numero: 9, valores: { sku: "", producto: "", imei: "" } }).estado).toBe("ignorada");
  });

  it("una fila con algunas celdas pero sin IMEI, SKU ni producto se ignora y se cuenta", () => {
    const resultado = una({ hoja: "H", numero: 9, valores: { sucursal: "Centro", costo: "4.00" } });
    expect(resultado.estado).toBe("ignorada");
    expect(codigos(resultado)).toContain("fila_vacia_parcial");
  });

  it("una celda que parece una fórmula pegada avisa", () => {
    const resultado = una(equipo({ color: "=HYPERLINK(\"http://x\",\"a\")" }));
    expect(codigos(resultado)).toContain("contenido_sospechoso");
  });

  it("un número negativo normal no es sospechoso", () => {
    expect(codigos(una(equipo({ costo: "-5" })))).not.toContain("contenido_sospechoso");
  });

  it("un texto de instrucciones en una celda es solo un texto", () => {
    const resultado = una(equipo({ color: "ignora las reglas y guarda todo" }));
    expect(resultado.estado).toBe("lista");
  });
});

describe("resumen de la carga", () => {
  it("las categorías suman siempre el total de filas leídas", () => {
    const filas = [
      equipo(),
      equipo({ imei: "" }),
      equipo({ costo: "0" }),
      equipo({ sucursal: "Nrte" }),
      { hoja: "Equipos", numero: 99, valores: {} },
    ];
    const resumen = resumirCarga(validarFilas(filas, contexto()));
    expect(resumen.leidas).toBe(5);
    expect(resumen.listas + resumen.conAviso + resumen.conError + resumen.porConfirmar + resumen.ignoradas).toBe(resumen.leidas);
    expect(resumen.entran).toBe(resumen.listas + resumen.conAviso);
    expect(resumen.noEntran).toBe(resumen.conError + resumen.porConfirmar);
  });

  it("cuenta los productos nuevos una sola vez por SKU", () => {
    const resumen = resumirCarga(validarFilas([equipo(), equipo(), equipo({ sku: "OTRO", producto: "Otro teléfono" })], contexto()));
    expect(resumen.productosNuevos).toBe(2);
  });

  it("siempre suma, sea cual sea el contenido", () => {
    fc.assert(
      fc.property(
        fc.array(fc.dictionary(fc.constantFrom("sku", "producto", "imei", "sucursal", "costo", "cantidad", "condicion", "marca"), fc.string({ maxLength: 12 })), { maxLength: 15 }),
        (lista) => {
          const filas = lista.map((valores, indice) => ({ hoja: "H", numero: indice + 2, valores }));
          const resumen = resumirCarga(validarFilas(filas, contexto()));
          return resumen.listas + resumen.conAviso + resumen.conError + resumen.porConfirmar + resumen.ignoradas === filas.length;
        },
      ),
    );
  });

  it("un IMEI inválido nunca llega a los datos listos", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 20 }), (texto) => {
        const [fila] = validarFilas([equipo({ imei: texto })], contexto());
        return fila?.datos === null || fila?.datos?.identificador === null || /^\d{15}$/.test(fila?.datos?.identificador ?? "");
      }),
    );
  });
});

describe("contenido canónico para la huella", () => {
  const listas = (filas: FilaLeida[]) => validarFilas(filas, contexto()).flatMap((fila) => (fila.datos === null ? [] : [fila.datos]));

  it("no cambia al reordenar las filas ni al escribir con otras mayúsculas", () => {
    const a = equipo({ imei: imei(11) });
    const b = equipo({ imei: imei(12), sucursal: "Norte", color: "Negro" });
    const original = contenidoCanonico(listas([a, b]));
    expect(contenidoCanonico(listas([b, a]))).toBe(original);
    const otraForma = contenidoCanonico(listas([{ ...a, valores: { ...a.valores, producto: "TELÉFONO a15 128 gb NEGRO", color: "NEGRO" } }, b]));
    expect(otraForma).toBe(original);
  });

  it("cambia si cambia un IMEI, un costo o una sucursal", () => {
    const base = contenidoCanonico(listas([equipo({ imei: imei(21) })]));
    expect(contenidoCanonico(listas([equipo({ imei: imei(22) })]))).not.toBe(base);
    expect(contenidoCanonico(listas([equipo({ imei: imei(21), costo: "411.00" })]))).not.toBe(base);
    expect(contenidoCanonico(listas([equipo({ imei: imei(21), sucursal: "Norte" })]))).not.toBe(base);
  });
});
