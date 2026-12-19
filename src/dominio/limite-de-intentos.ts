export interface Limitador {
  readonly intentar: (clave: string, ahoraMs: number) => boolean;
  readonly reiniciar: () => void;
}

const clavesParaLimpiar = 5000;

/** Seguridad · Crear un limitador que corta a quien intenta demasiadas veces en una ventana de tiempo */
export function crearLimitador(configuracion: { readonly maximo: number; readonly ventanaMs: number }): Limitador {
  const intentos = new Map<string, number[]>();

  function limpiar(ahoraMs: number): void {
    for (const [clave, instantes] of intentos) {
      const vigentes = instantes.filter((instante) => instante > ahoraMs - configuracion.ventanaMs);
      if (vigentes.length === 0) {
        intentos.delete(clave);
      } else {
        intentos.set(clave, vigentes);
      }
    }
  }

  return {
    intentar(clave, ahoraMs) {
      if (intentos.size > clavesParaLimpiar) {
        limpiar(ahoraMs);
      }
      const vigentes = (intentos.get(clave) ?? []).filter((instante) => instante > ahoraMs - configuracion.ventanaMs);
      if (vigentes.length >= configuracion.maximo) {
        intentos.set(clave, vigentes);
        return false;
      }
      intentos.set(clave, [...vigentes, ahoraMs]);
      return true;
    },
    reiniciar() {
      intentos.clear();
    },
  };
}
