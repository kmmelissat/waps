import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { validarDatosDeCompra, type DatosDeCompraEscritos } from "@/dominio/compra";

const espaciosArb = fc.stringMatching(/^[ \t\n]{0,4}$/);
const letrasArb = fc.stringMatching(/^[a-zA-Z]+$/);

const nombreValidoArb = fc.stringMatching(/^[a-zA-Z]{2,30}$/);
const direccionValidaArb = fc.stringMatching(/^[a-zA-Z0-9]{6,60}$/);

const telefonoValidoArb = fc
  .tuple(
    fc.boolean(),
    fc.array(fc.tuple(fc.integer({ min: 0, max: 9 }), fc.constantFrom("", " ", "-")), { minLength: 8, maxLength: 15 }),
  )
  .map(([conMas, pares]) => `${conMas ? "+" : ""}${pares.map(([digito, separador]) => `${digito}${separador}`).join("")}`.trim());

const entradaArb: fc.Arbitrary<DatosDeCompraEscritos> = fc.record({
  nombre: fc.string({ maxLength: 120 }),
  telefono: fc.string({ maxLength: 30 }),
  modalidad: fc.constantFrom("recoger" as const, "entrega" as const),
  direccion: fc.option(fc.string({ maxLength: 250 }), { nil: undefined }),
  referencia: fc.option(fc.string({ maxLength: 250 }), { nil: undefined }),
});

const entradaValidaArb: fc.Arbitrary<DatosDeCompraEscritos> = fc.record({
  nombre: nombreValidoArb,
  telefono: telefonoValidoArb,
  modalidad: fc.constantFrom("recoger" as const, "entrega" as const),
  direccion: direccionValidaArb,
  referencia: fc.option(fc.stringMatching(/^[a-zA-Z0-9]{0,40}$/), { nil: undefined }),
});

function digitosDe(texto: string): number {
  return texto.replace(/\D/g, "").length;
}

describe("datos de la compra, con cualquier texto", () => {
  it("nunca falla y siempre responde con datos o con errores, nunca con ambos", () => {
    fc.assert(
      fc.property(entradaArb, (entrada) => {
        const resultado = validarDatosDeCompra(entrada);
        if (resultado.ok) {
          expect("errores" in resultado).toBe(false);
        } else {
          expect(Object.keys(resultado.errores).length).toBeGreaterThan(0);
        }
      }),
    );
  });

  it("con recogida, jamás pide ni guarda dirección o referencia", () => {
    fc.assert(
      fc.property(entradaArb, (entrada) => {
        const resultado = validarDatosDeCompra({ ...entrada, modalidad: "recoger" });
        if (resultado.ok) {
          expect(resultado.datos.direccion).toBeNull();
          expect(resultado.datos.referencia).toBeNull();
        } else {
          expect(Object.keys(resultado.errores).every((campo) => campo === "nombre" || campo === "telefono")).toBe(true);
        }
      }),
    );
  });

  it("todo lo que se acepta sale sin espacios sobrantes y con el largo permitido", () => {
    fc.assert(
      fc.property(entradaValidaArb, espaciosArb, fc.stringMatching(/^[ \t\n]{1,4}$/), (base, borde, medio) => {
        const entrada: DatosDeCompraEscritos = {
          ...base,
          nombre: `${borde}${base.nombre}${medio}${base.nombre}${borde}`,
          direccion: `${borde}${base.direccion ?? ""}${medio}${base.direccion ?? ""}${borde}`,
        };
        const resultado = validarDatosDeCompra(entrada);
        expect(resultado.ok).toBe(true);
        if (!resultado.ok) {
          return;
        }
        const { nombre, telefono, direccion, referencia } = resultado.datos;
        for (const texto of [nombre, telefono, direccion, referencia]) {
          if (texto !== null) {
            expect(texto).toBe(texto.trim());
            expect(texto).not.toMatch(/\s{2,}|[\t\n\r]/);
          }
        }
        expect(nombre.length).toBeGreaterThanOrEqual(2);
        expect(nombre.length).toBeLessThanOrEqual(80);
        expect(digitosDe(telefono)).toBeGreaterThanOrEqual(8);
        expect(digitosDe(telefono)).toBeLessThanOrEqual(15);
        expect(referencia === null || referencia !== "").toBe(true);
      }),
    );
  });
});

describe("datos válidos de la compra", () => {
  it("siempre se aceptan", () => {
    fc.assert(
      fc.property(entradaValidaArb, (entrada) => {
        expect(validarDatosDeCompra(entrada).ok).toBe(true);
      }),
    );
  });

  it("rodear los textos de espacios no cambia el resultado", () => {
    fc.assert(
      fc.property(entradaValidaArb, espaciosArb, espaciosArb, espaciosArb, (entrada, a, b, c) => {
        const rodeada: DatosDeCompraEscritos = {
          ...entrada,
          nombre: `${a}${entrada.nombre}${b}`,
          telefono: `${b}${entrada.telefono}${c}`,
          direccion: `${c}${entrada.direccion ?? ""}${a}`,
          referencia: `${a}${entrada.referencia ?? ""}${c}`,
        };
        expect(validarDatosDeCompra(rodeada)).toEqual(validarDatosDeCompra(entrada));
      }),
    );
  });

  it("varios espacios entre palabras del nombre quedan en uno solo", () => {
    fc.assert(
      fc.property(letrasArb, letrasArb, fc.stringMatching(/^[ \t]{1,5}$/), (nombre, apellido, separador) => {
        fc.pre(nombre.length + apellido.length + 1 <= 80);
        const resultado = validarDatosDeCompra({ nombre: `${nombre}${separador}${apellido}`, telefono: "7744-9291", modalidad: "recoger" });
        expect(resultado).toMatchObject({ ok: true, datos: { nombre: `${nombre} ${apellido}` } });
      }),
    );
  });

  it("validar de nuevo los datos ya limpios da lo mismo", () => {
    fc.assert(
      fc.property(entradaValidaArb, (entrada) => {
        const primera = validarDatosDeCompra(entrada);
        if (!primera.ok) {
          expect.unreachable("los datos válidos deben aceptarse");
          return;
        }
        const segunda = validarDatosDeCompra({
          nombre: primera.datos.nombre,
          telefono: primera.datos.telefono,
          modalidad: entrada.modalidad,
          direccion: primera.datos.direccion ?? undefined,
          referencia: primera.datos.referencia ?? undefined,
        });
        expect(segunda).toEqual(primera);
      }),
    );
  });

  it("con entrega guarda la dirección, y la referencia solo si escribieron algo", () => {
    fc.assert(
      fc.property(entradaValidaArb, (entrada) => {
        const resultado = validarDatosDeCompra({ ...entrada, modalidad: "entrega" });
        expect(resultado.ok).toBe(true);
        if (resultado.ok) {
          expect(resultado.datos.direccion).toBe(entrada.direccion);
          expect(resultado.datos.referencia).toBe(entrada.referencia === undefined || entrada.referencia === "" ? null : entrada.referencia);
        }
      }),
    );
  });
});

describe("límites de cada campo", () => {
  it("el nombre vale entre 2 y 80 caracteres", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 120 }), (largo) => {
        const resultado = validarDatosDeCompra({ nombre: "a".repeat(largo), telefono: "7744-9291", modalidad: "recoger" });
        expect(resultado.ok).toBe(largo >= 2 && largo <= 80);
        if (!resultado.ok) {
          expect(resultado.errores.nombre).toBe("Escribe tu nombre");
        }
      }),
    );
  });

  it("el teléfono vale entre 8 y 15 dígitos", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 25 }), (digitos) => {
        const resultado = validarDatosDeCompra({ nombre: "Ana López", telefono: "7".repeat(digitos), modalidad: "recoger" });
        expect(resultado.ok).toBe(digitos >= 8 && digitos <= 15);
        if (!resultado.ok) {
          expect(resultado.errores.telefono).toBe("Revisa tu teléfono");
        }
      }),
    );
  });

  it("un teléfono con cualquier carácter que no sea dígito, espacio, guion, paréntesis o + inicial se rechaza", () => {
    fc.assert(
      fc.property(
        fc.string({ unit: fc.constantFrom("a", "b", "x", "Z", ".", ",", ";", ":", "/", "_", "*", "#", "@", "!", "$", "%", "&", "=", "ñ", "é"), minLength: 1, maxLength: 3 }),
        fc.integer({ min: 0, max: 9 }),
        (intruso, posicion) => {
          const base = "77449291";
          const telefono = `${base.slice(0, posicion % base.length)}${intruso}${base.slice(posicion % base.length)}`;
          const resultado = validarDatosDeCompra({ nombre: "Ana López", telefono, modalidad: "recoger" });
          expect(!resultado.ok && resultado.errores.telefono).toBe("Revisa tu teléfono");
        },
      ),
    );
  });

  it("la dirección con entrega vale entre 6 y 200 caracteres", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 260 }), (largo) => {
        const resultado = validarDatosDeCompra({ nombre: "Ana López", telefono: "7744-9291", modalidad: "entrega", direccion: "d".repeat(largo) });
        expect(resultado.ok).toBe(largo >= 6 && largo <= 200);
      }),
    );
  });

  it("la referencia con entrega admite hasta 200 caracteres", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 260 }), (largo) => {
        const resultado = validarDatosDeCompra({
          nombre: "Ana López",
          telefono: "7744-9291",
          modalidad: "entrega",
          direccion: "Calle Los Pinos 12",
          referencia: "r".repeat(largo),
        });
        expect(resultado.ok).toBe(largo <= 200);
      }),
    );
  });

  it("los errores de un campo no dependen de los otros", () => {
    fc.assert(
      fc.property(entradaArb, entradaArb, (a, b) => {
        const mezclada = validarDatosDeCompra({ ...a, telefono: b.telefono });
        const sola = validarDatosDeCompra({ ...b, nombre: a.nombre, modalidad: a.modalidad, direccion: a.direccion, referencia: a.referencia });
        const errorDeTelefono = (resultado: ReturnType<typeof validarDatosDeCompra>) => (resultado.ok ? undefined : resultado.errores.telefono);
        expect(errorDeTelefono(mezclada)).toBe(errorDeTelefono(sola));
      }),
    );
  });
});
