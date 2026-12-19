import { describe, expect, it } from "vitest";
import { validarDatosDeCompra } from "@/dominio/compra";

const base = { nombre: "Ana López", telefono: "7744-9291", modalidad: "recoger" as const };

describe("datos de la compra sin cuenta", () => {
  it("acepta nombre y teléfono y los deja limpios", () => {
    expect(validarDatosDeCompra({ ...base, nombre: "  Ana   López ", telefono: " 7744-9291 " })).toEqual({
      ok: true,
      datos: { nombre: "Ana López", telefono: "7744-9291", direccion: null, referencia: null },
    });
  });

  it.each(["7744-9291", "77449291", "+503 7744 9291", "(503) 7744-9291", "503-7744-9291"])("acepta el teléfono %s", (telefono) => {
    expect(validarDatosDeCompra({ ...base, telefono }).ok).toBe(true);
  });

  it.each(["", "123", "abcdefgh", "7744-929", "1234567890123456", "7744-9291 ext 5", "77449291; drop"])("rechaza el teléfono %j", (telefono) => {
    const resultado = validarDatosDeCompra({ ...base, telefono });
    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.errores.telefono).toBe("Revisa tu teléfono");
  });

  it("pide un nombre de al menos dos letras y no más de 80", () => {
    for (const nombre of ["", " ", "A", "x".repeat(81)]) {
      const resultado = validarDatosDeCompra({ ...base, nombre });
      expect(!resultado.ok && resultado.errores.nombre).toBe("Escribe tu nombre");
    }
  });

  it("con recogida ignora la dirección que haya quedado escrita", () => {
    expect(validarDatosDeCompra({ ...base, direccion: "Calle 1", referencia: "Casa azul" })).toMatchObject({
      ok: true,
      datos: { direccion: null, referencia: null },
    });
  });

  it("con entrega local exige la dirección y deja la referencia opcional", () => {
    const sin = validarDatosDeCompra({ ...base, modalidad: "entrega", direccion: "  " });
    expect(!sin.ok && sin.errores.direccion).toBe("Escribe tu dirección");
    const con = validarDatosDeCompra({ ...base, modalidad: "entrega", direccion: " Calle Los Pinos 12, Santa Tecla ", referencia: " Portón negro " });
    expect(con).toMatchObject({ ok: true, datos: { direccion: "Calle Los Pinos 12, Santa Tecla", referencia: "Portón negro" } });
    expect(validarDatosDeCompra({ ...base, modalidad: "entrega", direccion: "Calle Los Pinos 12" })).toMatchObject({ ok: true, datos: { referencia: null } });
  });

  it("rechaza direcciones o referencias demasiado largas", () => {
    const larga = validarDatosDeCompra({ ...base, modalidad: "entrega", direccion: "x".repeat(201) });
    expect(!larga.ok && larga.errores.direccion).toBe("Escribe tu dirección");
    const referencia = validarDatosDeCompra({ ...base, modalidad: "entrega", direccion: "Calle Los Pinos 12", referencia: "x".repeat(201) });
    expect(!referencia.ok && referencia.errores.referencia).toBe("La referencia es muy larga");
  });

  it("junta todos los errores a la vez", () => {
    const resultado = validarDatosDeCompra({ nombre: "", telefono: "1", modalidad: "entrega" });
    expect(!resultado.ok && Object.keys(resultado.errores).sort()).toEqual(["direccion", "nombre", "telefono"]);
  });
});
