import { describe, expect, it } from "vitest";
import { intervaloDeActualizacionMs, lecturasExtraPorVentana, pestanasPorClienteEsperadas, ventanaDeLimitesMs } from "@/config/tienda";
import { cupoDeLecturas, crearLimitador } from "@/dominio/limite-de-intentos";
import { maximoDeLecturas } from "@/servidor/limites";

describe("el cupo de lecturas alcanza para el sondeo de la pantalla del pedido", () => {
  it("varias pestañas de un mismo cliente sondeando todo el tiempo nunca son rechazadas", () => {
    const limitador = crearLimitador({ maximo: maximoDeLecturas, ventanaMs: ventanaDeLimitesMs });
    const rechazadas: number[] = [];
    for (let tiempo = 0; tiempo <= ventanaDeLimitesMs * 3; tiempo += intervaloDeActualizacionMs) {
      for (let pestana = 0; pestana < pestanasPorClienteEsperadas; pestana += 1) {
        if (!limitador.intentar("cliente", tiempo)) {
          rechazadas.push(tiempo);
        }
      }
    }
    expect(rechazadas).toEqual([]);
  });

  it("el cupo sale del intervalo, la ventana y las pestañas esperadas, con margen para cargas y navegación", () => {
    expect(maximoDeLecturas).toBe(
      cupoDeLecturas({ ventanaMs: ventanaDeLimitesMs, intervaloMs: intervaloDeActualizacionMs, pestanas: pestanasPorClienteEsperadas, margen: lecturasExtraPorVentana }),
    );
  });

  it("calcula el cupo redondeando hacia arriba", () => {
    expect(cupoDeLecturas({ ventanaMs: 1000, intervaloMs: 300, pestanas: 2, margen: 5 })).toBe(2 * 4 + 5);
  });
});
