import { describe, expect, it } from "vitest";
import { estadosDePedido } from "@/config/estados";
import { accionesOfrecidas, estadosDeOrigenPermitidos } from "@/dominio/permisos";
import type { Rol } from "@/dominio/tipos";

const reglas = { cancelado: "cancelado", cancelablesPorSucursal: ["reservado"], exigenMotivo: ["pagado", "preparado"] };

function ofrecidas(rol: Rol, estado: string) {
  return accionesOfrecidas(rol, estado, estadosDePedido, reglas).map((accion) => [accion.a, accion.motivo]);
}

describe("acciones que se ofrecen según el rol y el estado", () => {
  it("el dueño avanza y cancela; el motivo es opcional sin pagar y obligatorio después", () => {
    expect(ofrecidas("dueno", "reservado")).toEqual([["pagado", "sin"], ["cancelado", "opcional"]]);
    expect(ofrecidas("dueno", "pagado")).toEqual([["preparado", "sin"], ["cancelado", "obligatorio"]]);
    expect(ofrecidas("dueno", "preparado")).toEqual([["entregado", "sin"], ["cancelado", "obligatorio"]]);
  });

  it("la sucursal solo cancela lo que todavía no se pagó", () => {
    expect(ofrecidas("sucursal", "reservado")).toEqual([["pagado", "sin"], ["cancelado", "opcional"]]);
    expect(ofrecidas("sucursal", "pagado")).toEqual([["preparado", "sin"]]);
    expect(ofrecidas("sucursal", "preparado")).toEqual([["entregado", "sin"]]);
  });

  it.each<Rol>(["dueno", "sucursal", "repartidor"])("%s no puede hacer nada con un pedido terminado", (rol) => {
    expect(ofrecidas(rol, "entregado")).toEqual([]);
    expect(ofrecidas(rol, "cancelado")).toEqual([]);
  });

  it.each(["reservado", "pagado", "preparado"])("el repartidor no ofrece nada en %s", (estado) => {
    expect(ofrecidas("repartidor", estado)).toEqual([]);
  });

  it("un pedido vencido no se puede pagar ni por ningún rol", () => {
    for (const rol of ["dueno", "sucursal", "repartidor"] as const) {
      expect(ofrecidas(rol, "cancelado").some(([a]) => a === "pagado")).toBe(false);
    }
  });
});

describe("desde qué estados puede cada rol", () => {
  it("la sucursal cancela solo desde los estados sin pagar y el repartidor desde ninguno", () => {
    expect(estadosDeOrigenPermitidos("sucursal", "cancelado", reglas)).toEqual(["reservado"]);
    expect(estadosDeOrigenPermitidos("sucursal", "pagado", reglas)).toBe("cualquiera");
    expect(estadosDeOrigenPermitidos("dueno", "cancelado", reglas)).toBe("cualquiera");
    expect(estadosDeOrigenPermitidos("repartidor", "pagado", reglas)).toEqual([]);
  });
});
