import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { reglasDeEntrega as reglas } from "@/config/entregas";
import { estadosDeEntrega, estadosDePedido } from "@/config/estados";
import { accionesDeEntrega, esperaQueElPedidoEsteListo, sePuedeAsignar, sePuedeCambiarDireccion, type SituacionDeEntrega } from "@/dominio/entregas";
import { transicionPermitida } from "@/dominio/maquina-estados";
import { roles } from "@/dominio/tipos";

const situacion = (cambios: Partial<SituacionDeEntrega>): SituacionDeEntrega => ({
  rol: "dueno",
  estado: "asignada",
  estadoDePedido: "preparado",
  esSuRepartidor: false,
  ...cambios,
});

const destinos = (cambios: Partial<SituacionDeEntrega>) => accionesDeEntrega(situacion(cambios), estadosDeEntrega, reglas).map((accion) => accion.a);

const cualquierSituacion = fc.record({
  rol: fc.constantFrom(...roles),
  estado: fc.constantFrom(...Object.keys(estadosDeEntrega.transiciones)),
  estadoDePedido: fc.constantFrom(...Object.keys(estadosDePedido.transiciones)),
  esSuRepartidor: fc.boolean(),
});

describe("acciones de una entrega", () => {
  it("el repartidor solo actúa sobre las suyas: sale, entrega o marca fallida", () => {
    expect(destinos({ rol: "repartidor", esSuRepartidor: false })).toEqual([]);
    expect(destinos({ rol: "repartidor", esSuRepartidor: true })).toEqual(["en_camino"]);
    expect(destinos({ rol: "repartidor", esSuRepartidor: true, estado: "en_camino" })).toEqual(["entregada", "fallida"]);
    expect(destinos({ rol: "repartidor", esSuRepartidor: true, estado: "fallida" })).toEqual([]);
  });

  it("no se sale mientras el pedido no esté preparado", () => {
    expect(destinos({ rol: "repartidor", esSuRepartidor: true, estadoDePedido: "pagado" })).toEqual([]);
    expect(esperaQueElPedidoEsteListo(situacion({ estadoDePedido: "pagado" }), estadosDeEntrega, reglas)).toBe(true);
    expect(esperaQueElPedidoEsteListo(situacion({ estadoDePedido: "preparado" }), estadosDeEntrega, reglas)).toBe(false);
    expect(esperaQueElPedidoEsteListo(situacion({ estadoDePedido: "cancelado" }), estadosDeEntrega, reglas)).toBe(false);
  });

  it("la tienda puede quitar al repartidor, salir o cancelar", () => {
    expect(destinos({})).toEqual(["en_camino", "pendiente", "cancelada"]);
  });

  it("la entrega fallida pide motivo", () => {
    const fallida = accionesDeEntrega(situacion({ estado: "en_camino" }), estadosDeEntrega, reglas).find((accion) => accion.a === "fallida");
    expect(fallida?.motivo).toBe("obligatorio");
  });

  it("con el pedido cancelado solo queda cancelar o marcar fallida", () => {
    expect(destinos({ estadoDePedido: "cancelado" })).toEqual(["cancelada"]);
    expect(destinos({ estadoDePedido: "cancelado", estado: "en_camino" })).toEqual(["fallida"]);
  });

  it("nunca ofrece un cambio que el diagrama no permite", () => {
    fc.assert(
      fc.property(cualquierSituacion, (caso) => {
        for (const accion of accionesDeEntrega(caso, estadosDeEntrega, reglas)) {
          expect(transicionPermitida(estadosDeEntrega, caso.estado, accion.a)).toBe(true);
        }
      }),
    );
  });

  it("un repartidor nunca asigna ni cambia la dirección", () => {
    fc.assert(
      fc.property(cualquierSituacion, (caso) => {
        const comoRepartidor = { ...caso, rol: "repartidor" as const };
        expect(sePuedeAsignar(comoRepartidor, estadosDeEntrega, reglas)).toBe(false);
        expect(sePuedeCambiarDireccion(comoRepartidor, reglas)).toBe(false);
      }),
    );
  });

  it("se asigna una pendiente o una fallida, nunca de un pedido cancelado", () => {
    expect(sePuedeAsignar(situacion({ estado: "pendiente" }), estadosDeEntrega, reglas)).toBe(true);
    expect(sePuedeAsignar(situacion({ estado: "fallida" }), estadosDeEntrega, reglas)).toBe(true);
    expect(sePuedeAsignar(situacion({ estado: "en_camino" }), estadosDeEntrega, reglas)).toBe(false);
    expect(sePuedeAsignar(situacion({ estado: "pendiente", estadoDePedido: "cancelado" }), estadosDeEntrega, reglas)).toBe(false);
  });

  it("la dirección no se cambia en camino ni al terminar", () => {
    expect(sePuedeCambiarDireccion(situacion({ estado: "asignada" }), reglas)).toBe(true);
    for (const estado of ["en_camino", "entregada", "cancelada"]) {
      expect(sePuedeCambiarDireccion(situacion({ estado }), reglas)).toBe(false);
    }
  });
});
