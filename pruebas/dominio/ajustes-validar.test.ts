import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { normalizarTelefono, validarAjustes, type AjustesDelComercio } from "@/dominio/ajustes/validar";

const hoy = "2026-12-22";
const codigosDeSucursal = ["centro", "norte"];

const validar = (ajustes: AjustesDelComercio) => validarAjustes(ajustes, { hoy, codigosDeSucursal });

describe("normalizarTelefono", () => {
  it("quita espacios, guiones, paréntesis y el signo más", () => {
    expect(normalizarTelefono("+503 7744-9291")).toBe("50377449291");
    expect(normalizarTelefono("(503) 7744 9291")).toBe("50377449291");
  });

  it("deja el texto sin dígitos como vacío", () => {
    expect(normalizarTelefono("llamar")).toBe("");
  });

  it("es idempotente y solo devuelve dígitos", () => {
    fc.assert(
      fc.property(fc.string(), (texto) => {
        const una = normalizarTelefono(texto);
        expect(una).toMatch(/^\d*$/);
        expect(normalizarTelefono(una)).toBe(una);
      }),
    );
  });
});

describe("validarAjustes", () => {
  it("acepta un borrador vacío", () => {
    expect(validar({})).toEqual({ valido: true, errores: [], ajustes: {} });
  });

  it("normaliza el WhatsApp y rechaza el que no tiene entre 8 y 15 dígitos", () => {
    const bueno = validar({ whatsapp: "+503 7744-9291" });
    expect(bueno.valido && bueno.ajustes.whatsapp).toBe("50377449291");
    const corto = validar({ whatsapp: "1234" });
    expect(corto.valido).toBe(false);
    expect(corto.errores).toEqual([{ ruta: "whatsapp", mensaje: "El WhatsApp debe tener entre 8 y 15 dígitos con el código de país" }]);
  });

  it("valida cada contacto y avisa de teléfonos repetidos", () => {
    const resultado = validar({
      contactos: [
        { etiqueta: "Ventas", telefono: "50377449291" },
        { etiqueta: "", telefono: "50377449291" },
        { etiqueta: "Soporte", telefono: "12" },
      ],
    });
    expect(resultado.errores.map((error) => error.ruta)).toEqual(["contactos.1.etiqueta", "contactos.1.telefono", "contactos.2.telefono"]);
  });

  it("exige un plazo de reserva entero entre 1 y 720 horas", () => {
    for (const horas of [0, -3, 1.5, 721, Number.NaN]) {
      expect(validar({ horasParaPagar: horas }).errores[0]?.ruta).toBe("horasParaPagar");
    }
    for (const horas of [1, 48, 720]) {
      expect(validar({ horasParaPagar: horas }).valido).toBe(true);
    }
  });

  it("solo edita sucursales que existen y exige nombre", () => {
    const resultado = validar({
      sucursales: [
        { codigo: "centro", nombre: "  ", horario: "Lun a Vie 9:00 a 18:00" },
        { codigo: "fantasma", nombre: "Otra" },
      ],
    });
    expect(resultado.errores).toEqual([
      { ruta: "sucursales.0.nombre", mensaje: "El nombre de la sucursal no puede estar vacío" },
      { ruta: "sucursales.1.codigo", mensaje: "La sucursal «fantasma» no existe" },
    ]);
  });

  it("rechaza sucursales repetidas y horarios demasiado largos", () => {
    const resultado = validar({
      sucursales: [
        { codigo: "centro", nombre: "Centro" },
        { codigo: "centro", nombre: "Centro 2", horario: "x".repeat(201) },
      ],
    });
    expect(resultado.errores.map((error) => error.ruta)).toEqual(["sucursales.1.codigo", "sucursales.1.horario"]);
  });

  it("valida promociones: título, texto y una fecha real que no haya pasado", () => {
    const resultado = validar({
      promociones: [
        { titulo: "Buen fin", texto: "20% en accesorios", vigenciaHasta: "2026-12-31" },
        { titulo: "", texto: "x" },
        { titulo: "Vieja", texto: "x", vigenciaHasta: "2026-12-21" },
        { titulo: "Rara", texto: "x", vigenciaHasta: "2026-02-30" },
      ],
    });
    expect(resultado.errores).toEqual([
      { ruta: "promociones.1.titulo", mensaje: "La promoción necesita un título" },
      { ruta: "promociones.2.vigenciaHasta", mensaje: "La fecha de vigencia ya pasó" },
      { ruta: "promociones.3.vigenciaHasta", mensaje: "La fecha no existe; use el formato AAAA-MM-DD" },
    ]);
  });

  it("acepta la vigencia que termina hoy", () => {
    expect(validar({ promociones: [{ titulo: "Hoy", texto: "x", vigenciaHasta: hoy }] }).valido).toBe(true);
  });

  it("limita las promociones a 10", () => {
    const promociones = Array.from({ length: 11 }, (_, i) => ({ titulo: `P${i}`, texto: "x" }));
    expect(validar({ promociones }).errores).toEqual([{ ruta: "promociones", mensaje: "Pueden ser hasta 10 promociones" }]);
  });

  it("exige título y texto en la garantía, y puntos no vacíos", () => {
    const resultado = validar({ garantia: { titulo: "Garantía", texto: "", puntos: ["12 meses", " "] } });
    expect(resultado.errores.map((error) => error.ruta)).toEqual(["garantia.texto", "garantia.puntos.1"]);
  });

  it("exige al menos una forma de pago con título y texto", () => {
    expect(validar({ pagos: { titulo: "Pagos", formas: [] } }).errores).toEqual([
      { ruta: "pagos.formas", mensaje: "Agregue al menos una forma de pago" },
    ]);
    const resultado = validar({ pagos: { titulo: "Pagos", formas: [{ titulo: "Efectivo", texto: "" }] } });
    expect(resultado.errores.map((error) => error.ruta)).toEqual(["pagos.formas.0.texto"]);
  });

  it("recorta los textos y deja fuera los campos vacíos opcionales", () => {
    const resultado = validar({
      sucursales: [{ codigo: "norte", nombre: "  Norte ", direccion: " ", horario: " 9 a 5 " }],
      promociones: [{ etiqueta: " ", titulo: " Oferta ", texto: " Texto ", vigenciaHasta: "" }],
    });
    expect(resultado.valido).toBe(true);
    expect(resultado.ajustes.sucursales).toEqual([{ codigo: "norte", nombre: "Norte", horario: "9 a 5" }]);
    expect(resultado.ajustes.promociones).toEqual([{ titulo: "Oferta", texto: "Texto" }]);
  });

  it("nunca devuelve ajustes válidos si hay errores", () => {
    fc.assert(
      fc.property(fc.string(), fc.integer(), (whatsapp, horas) => {
        const resultado = validar({ whatsapp, horasParaPagar: horas });
        expect(resultado.valido).toBe(resultado.errores.length === 0);
      }),
    );
  });
});
