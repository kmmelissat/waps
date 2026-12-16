import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { accionesQueCambianPedidosSinVencer } from "../ayudas/acciones";

function archivosTs(carpeta: string): string[] {
  return readdirSync(carpeta, { recursive: true, withFileTypes: true })
    .filter((entrada) => entrada.isFile() && /\.tsx?$/.test(entrada.name))
    .map((entrada) => path.posix.join(entrada.parentPath.split(path.sep).join("/"), entrada.name));
}

const accionCorrecta = `
export const pagar = definirAccion({
  async ejecutar({ db }) {
    await vencerPedidosSegunPlazoDelComercio(db, new Date());
    return cambiarEstadoDePedido(db, { id: "x", a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  },
});`;

const accionSinVencer = `
export const pagar = definirAccion({
  async ejecutar({ db }) {
    return cambiarEstadoDePedido(db, { id: "x", a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
  },
});`;

const accionQueVenceDespues = `
export const pagar = definirAccion({
  async ejecutar({ db }) {
    await cambiarEstadoDePedido(db, { id: "x", a: "pagado", usuarioId: null, soloDesde: "cualquiera" });
    return vencerPedidosSegunPlazoDelComercio(db, new Date());
  },
});`;

const accionSinCambios = `
export const ver = definirAccion({
  async ejecutar({ db }) {
    return obtenerPedido(db, { pedidoId: "x", alcance: "todas", ahora: new Date() });
  },
});`;

describe("accionesQueCambianPedidosSinVencer", () => {
  it("no marca una acción que vence antes de cambiar el estado", () => {
    expect(accionesQueCambianPedidosSinVencer(accionCorrecta)).toEqual([]);
  });

  it("marca una acción que cambia el estado sin vencer", () => {
    expect(accionesQueCambianPedidosSinVencer(accionSinVencer)).toEqual(["pagar"]);
  });

  it("marca una acción que vence después de cambiar el estado", () => {
    expect(accionesQueCambianPedidosSinVencer(accionQueVenceDespues)).toEqual(["pagar"]);
  });

  it("no marca una acción que no cambia estados", () => {
    expect(accionesQueCambianPedidosSinVencer(accionSinCambios)).toEqual([]);
  });

  it("marca solo la acción culpable cuando el archivo tiene varias", () => {
    expect(accionesQueCambianPedidosSinVencer(`${accionCorrecta}\n${accionSinVencer.replace("pagar", "preparar")}`)).toEqual(["preparar"]);
  });
});

describe("las acciones de servidor que cambian el estado de un pedido", () => {
  it("vencen los pedidos atrasados antes de cambiarlo", () => {
    const infractoras = archivosTs("src/servidor/acciones").flatMap((archivo) =>
      accionesQueCambianPedidosSinVencer(readFileSync(archivo, "utf8")).map((accion) => `${archivo}: ${accion}`),
    );
    expect(infractoras).toEqual([]);
  });
});
