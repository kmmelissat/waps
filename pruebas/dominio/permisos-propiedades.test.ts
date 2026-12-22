import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { estadosDePedido, reglasDeCambioDePedido } from "@/config/estados";
import type { MaquinaEstados } from "@/dominio/maquina-estados";
import {
  accionesOfrecidas,
  estadosDeOrigenPermitidos,
  puedeDecidirPropuestas,
  puedeGestionarOrdenesDeCompra,
  puedeOperarEnSucursal,
  puedeVerPropuestas,
  type ReglasDeCambioDePedido,
} from "@/dominio/permisos";
import { roles, type Rol } from "@/dominio/tipos";

const nombresDeEstado = ["a", "b", "c", "d", "e", "f"] as const;

const rolArb = fc.constantFrom<Rol>(...roles);

const escenarioArb = fc
  .uniqueArray(fc.constantFrom(...nombresDeEstado), { minLength: 2, maxLength: 6 })
  .chain((estados) =>
    fc.record({
      maquina: fc
        .tuple(...estados.map(() => fc.subarray(estados)))
        .map((destinos): MaquinaEstados => ({
          inicial: estados[0] ?? "a",
          transiciones: Object.fromEntries(estados.map((estado, i) => [estado, destinos[i] ?? []])),
        })),
      reglas: fc.record({
        cancelado: fc.constantFrom(...estados),
        cancelablesPorSucursal: fc.subarray(estados),
        exigenMotivo: fc.subarray(estados),
      }) satisfies fc.Arbitrary<ReglasDeCambioDePedido>,
      estado: fc.constantFrom(...estados),
    }),
  );

describe("acciones ofrecidas, con cualquier diagrama y reglas", () => {
  it("nunca ofrecen un destino fuera del diagrama ni lo repiten", () => {
    fc.assert(
      fc.property(rolArb, escenarioArb, (rol, { maquina, reglas, estado }) => {
        const destinos = accionesOfrecidas(rol, estado, maquina, reglas).map((accion) => accion.a);
        const permitidos = maquina.transiciones[estado] ?? [];
        expect(destinos.every((destino) => permitidos.includes(destino))).toBe(true);
        expect(new Set(destinos).size).toBe(destinos.length);
      }),
    );
  });

  it("el dueño recibe todas las transiciones del estado, en el mismo orden", () => {
    fc.assert(
      fc.property(escenarioArb, ({ maquina, reglas, estado }) => {
        const destinos = accionesOfrecidas("dueno", estado, maquina, reglas).map((accion) => accion.a);
        expect(destinos).toEqual(maquina.transiciones[estado] ?? []);
      }),
    );
  });

  it("el repartidor no recibe nunca nada", () => {
    fc.assert(
      fc.property(escenarioArb, ({ maquina, reglas, estado }) => {
        expect(accionesOfrecidas("repartidor", estado, maquina, reglas)).toEqual([]);
      }),
    );
  });

  it("lo que ve la sucursal está dentro de lo que ve el dueño, con el mismo motivo", () => {
    fc.assert(
      fc.property(escenarioArb, ({ maquina, reglas, estado }) => {
        const dueno = accionesOfrecidas("dueno", estado, maquina, reglas);
        for (const accion of accionesOfrecidas("sucursal", estado, maquina, reglas)) {
          expect(dueno).toContainEqual(accion);
        }
      }),
    );
  });

  it("la sucursal solo pierde la cancelación, y solo fuera de los estados que puede cancelar", () => {
    fc.assert(
      fc.property(escenarioArb, ({ maquina, reglas, estado }) => {
        const dueno = accionesOfrecidas("dueno", estado, maquina, reglas).map((accion) => accion.a);
        const sucursal = accionesOfrecidas("sucursal", estado, maquina, reglas).map((accion) => accion.a);
        const perdidas = dueno.filter((destino) => !sucursal.includes(destino));
        expect(perdidas.every((destino) => destino === reglas.cancelado)).toBe(true);
        expect(perdidas.length === 0 || !reglas.cancelablesPorSucursal.includes(estado)).toBe(true);
        expect(sucursal.includes(reglas.cancelado) || !dueno.includes(reglas.cancelado) || perdidas.length === 1).toBe(true);
      }),
    );
  });

  it("solo cancelar lleva motivo, y es obligatorio exactamente en los estados que lo exigen", () => {
    fc.assert(
      fc.property(rolArb, escenarioArb, (rol, { maquina, reglas, estado }) => {
        for (const accion of accionesOfrecidas(rol, estado, maquina, reglas)) {
          const esperado =
            accion.a !== reglas.cancelado ? "sin" : reglas.exigenMotivo.includes(estado) ? "obligatorio" : "opcional";
          expect(accion.motivo).toBe(esperado);
        }
      }),
    );
  });

  it("un estado que el diagrama no conoce no ofrece nada", () => {
    fc.assert(
      fc.property(rolArb, escenarioArb, fc.string({ minLength: 1, maxLength: 8 }), (rol, { maquina, reglas }, texto) => {
        const desconocido = `zz-${texto}`;
        expect(accionesOfrecidas(rol, desconocido, maquina, reglas)).toEqual([]);
      }),
    );
  });

  it("agregar estados a los que la sucursal puede cancelar nunca le quita acciones", () => {
    fc.assert(
      fc.property(escenarioArb, fc.constantFrom(...nombresDeEstado), ({ maquina, reglas, estado }, extra) => {
        const antes = accionesOfrecidas("sucursal", estado, maquina, reglas);
        const ampliadas = { ...reglas, cancelablesPorSucursal: [...reglas.cancelablesPorSucursal, extra] };
        const despues = accionesOfrecidas("sucursal", estado, maquina, ampliadas);
        for (const accion of antes) {
          expect(despues).toContainEqual(accion);
        }
      }),
    );
  });
});

describe("estados de origen permitidos", () => {
  it("el dueño puede desde cualquiera y el repartidor desde ninguno, para cualquier destino", () => {
    fc.assert(
      fc.property(escenarioArb, fc.string(), ({ reglas }, destino) => {
        expect(estadosDeOrigenPermitidos("dueno", destino, reglas)).toBe("cualquiera");
        expect(estadosDeOrigenPermitidos("repartidor", destino, reglas)).toEqual([]);
      }),
    );
  });

  it("la sucursal queda limitada solo al cancelar", () => {
    fc.assert(
      fc.property(escenarioArb, fc.constantFrom(...nombresDeEstado), ({ reglas }, destino) => {
        const origenes = estadosDeOrigenPermitidos("sucursal", destino, reglas);
        if (destino === reglas.cancelado) {
          expect(origenes).toEqual(reglas.cancelablesPorSucursal);
        } else {
          expect(origenes).toBe("cualquiera");
        }
      }),
    );
  });
});

describe("permisos con la configuración real de pedidos", () => {
  const estados = Object.keys(estadosDePedido.transiciones);

  it("ningún rol ofrece cambios desde un estado final", () => {
    for (const rol of roles) {
      for (const final of estados.filter((estado) => (estadosDePedido.transiciones[estado] ?? []).length === 0)) {
        expect(accionesOfrecidas(rol, final, estadosDePedido, reglasDeCambioDePedido)).toEqual([]);
      }
    }
  });

  it("solo el dueño cancela un pedido ya pagado", () => {
    for (const estado of estados) {
      const puede = (rol: Rol) =>
        accionesOfrecidas(rol, estado, estadosDePedido, reglasDeCambioDePedido).some(
          (accion) => accion.a === reglasDeCambioDePedido.cancelado,
        );
      if (!reglasDeCambioDePedido.cancelablesPorSucursal.includes(estado)) {
        expect(puede("sucursal")).toBe(false);
      }
      expect(puede("repartidor")).toBe(false);
    }
  });
});

describe("operar en una sucursal", () => {
  const idsArb = fc.array(fc.uuid(), { maxLength: 6 });

  it("el dueño opera en cualquiera, aunque no tenga sucursales asignadas", () => {
    fc.assert(
      fc.property(idsArb, fc.uuid(), (sucursalesIds, sucursalId) => {
        expect(puedeOperarEnSucursal({ rol: "dueno", sucursalesIds }, sucursalId)).toBe(true);
      }),
    );
  });

  it("el repartidor no opera en ninguna, aunque la tenga asignada", () => {
    fc.assert(
      fc.property(idsArb, fc.uuid(), (sucursalesIds, sucursalId) => {
        expect(puedeOperarEnSucursal({ rol: "repartidor", sucursalesIds: [...sucursalesIds, sucursalId] }, sucursalId)).toBe(false);
      }),
    );
  });

  it("la sucursal opera exactamente en las que tiene asignadas", () => {
    fc.assert(
      fc.property(idsArb, fc.uuid(), (sucursalesIds, sucursalId) => {
        expect(puedeOperarEnSucursal({ rol: "sucursal", sucursalesIds }, sucursalId)).toBe(sucursalesIds.includes(sucursalId));
        expect(puedeOperarEnSucursal({ rol: "sucursal", sucursalesIds: [...sucursalesIds, sucursalId] }, sucursalId)).toBe(true);
      }),
    );
  });

  it("sin sucursales asignadas, la sucursal no opera en ninguna", () => {
    fc.assert(
      fc.property(fc.uuid(), (sucursalId) => {
        expect(puedeOperarEnSucursal({ rol: "sucursal", sucursalesIds: [] }, sucursalId)).toBe(false);
      }),
    );
  });
});

describe("permisos del agente y de las compras", () => {
  it("solo el dueño ve y decide propuestas y gestiona órdenes de compra", () => {
    fc.assert(
      fc.property(rolArb, (rol) => {
        const esDueno = rol === "dueno";
        expect(puedeVerPropuestas(rol)).toBe(esDueno);
        expect(puedeDecidirPropuestas(rol)).toBe(esDueno);
        expect(puedeGestionarOrdenesDeCompra(rol)).toBe(esDueno);
      }),
    );
  });
});
