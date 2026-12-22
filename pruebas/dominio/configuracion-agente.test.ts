import { describe, expect, it } from "vitest";
import { configuracionComercioFicticio } from "@/config/comercio-ficticio";
import { esquemaConfiguracionComercio } from "@/config/esquema-comercio";
import { configuracionTiendaCelulares } from "@/config/tienda-celulares";

function conAgente(agente: unknown) {
  return esquemaConfiguracionComercio.safeParse({ ...configuracionTiendaCelulares, agente });
}

describe("configuración del agente", () => {
  it("trae los topes por defecto y no fija ningún modelo", () => {
    for (const configuracion of [configuracionTiendaCelulares, configuracionComercioFicticio]) {
      expect(configuracion.agente).toEqual({
        precios: {},
        maximoDeLlamadasAlModelo: 8,
        maximoDeLlamadasAHerramientas: 20,
        maximoDeTokensDeSalida: 4000,
        maximoDeCaracteresPorHerramienta: 8000,
        maximoDeCaracteresDeRespuesta: 16000,
        plazoTotalEnMilisegundos: 120000,
        gastoDiarioEnCentavos: 100,
        gastoDiarioDeChatPorUsuarioEnCentavos: 25,
      });
    }
  });

  it("una configuración guardada sin bloque de agente sigue cargando", () => {
    const resultado = conAgente(undefined);
    expect(resultado.success && resultado.data.agente.gastoDiarioEnCentavos).toBe(100);
  });

  it("acepta modelo, precios y topes propios, incluido gasto en cero", () => {
    const resultado = conAgente({ modelo: "m", precios: { m: { entrada: 0.1, entradaEnCache: 0.01, salida: 0.5 } }, gastoDiarioEnCentavos: 0 });
    expect(resultado.success).toBe(true);
  });

  it.each([
    { maximoDeLlamadasAlModelo: 0 },
    { maximoDeTokensDeSalida: 1.5 },
    { gastoDiarioEnCentavos: -1 },
    { maximoDeCaracteresDeRespuesta: 0 },
    { plazoTotalEnMilisegundos: -1 },
    { plazoTotalEnMilisegundos: 1.5 },
    { precios: { m: { entrada: -1, entradaEnCache: 0, salida: 0 } } },
    { precios: { m: { entrada: 1 } } },
    { modelo: "" },
  ])("rechaza %o", (agente) => {
    expect(conAgente(agente).success).toBe(false);
  });
});
