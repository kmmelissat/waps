import { describe, expect, it } from "vitest";
import type { cambiarEstadoDePedido } from "@/datos/pedidos/cambiar-estado";

type Cambio = Parameters<typeof cambiarEstadoDePedido>[1];
type SoloDesdeEsObligatorio = object extends Pick<Cambio, "soloDesde"> ? false : true;
type AceptaCualquiera = "cualquiera" extends Cambio["soloDesde"] ? true : false;
type AceptaUnaLista = readonly string[] extends Cambio["soloDesde"] ? true : false;

describe("cambiarEstadoDePedido exige declarar desde qué estados", () => {
  it("soloDesde es obligatorio en el tipo y admite una lista o cualquiera", () => {
    const obligatorio: SoloDesdeEsObligatorio = true;
    const cualquiera: AceptaCualquiera = true;
    const lista: AceptaUnaLista = true;
    expect([obligatorio, cualquiera, lista]).toEqual([true, true, true]);
  });
});
