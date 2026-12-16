import { describe, expect, it } from "vitest";
import { estadoDePedidoCancelado, estadosDePedido, estadosDesdeLosQueSucursalPuedeCancelar } from "@/config/estados";
import { estadosDeOrigenPermitidos } from "@/dominio/permisos";

const reglas = { cancelado: estadoDePedidoCancelado, cancelablesPorSucursal: estadosDesdeLosQueSucursalPuedeCancelar };

describe("quién puede cambiar el estado de un pedido", () => {
  it("el dueño puede pasar a cualquier estado desde cualquiera", () => {
    for (const destino of Object.keys(estadosDePedido.transiciones)) {
      expect(estadosDeOrigenPermitidos("dueno", destino, reglas)).toBe("cualquiera");
    }
  });

  it("la sucursal avanza el pedido a cualquier estado que no sea cancelar", () => {
    for (const destino of ["pagado", "preparado", "entregado"]) {
      expect(estadosDeOrigenPermitidos("sucursal", destino, reglas)).toBe("cualquiera");
    }
  });

  it("la sucursal solo cancela pedidos que todavía no se pagaron", () => {
    expect(estadosDeOrigenPermitidos("sucursal", estadoDePedidoCancelado, reglas)).toEqual([estadosDePedido.inicial]);
  });

  it("el repartidor no cambia pedidos", () => {
    for (const destino of Object.keys(estadosDePedido.transiciones)) {
      expect(estadosDeOrigenPermitidos("repartidor", destino, reglas)).toEqual([]);
    }
  });

  it("lo que la sucursal puede cancelar está dentro del diagrama", () => {
    for (const origen of estadosDesdeLosQueSucursalPuedeCancelar) {
      expect(estadosDePedido.transiciones[origen]).toContain(estadoDePedidoCancelado);
    }
  });
});
