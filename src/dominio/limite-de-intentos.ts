export interface Limitador {
  readonly intentar: (clave: string, ahoraMs: number) => boolean;
  readonly superado: (clave: string, ahoraMs: number) => boolean;
  readonly registrar: (clave: string, ahoraMs: number) => void;
  readonly reiniciar: () => void;
}

const clavesParaLimpiar = 5000;

/** Seguridad · Calcular cuántas lecturas debe permitir un límite para que varias pantallas sondeando no se rechacen entre sí */
export function cupoDeLecturas(datos: { readonly ventanaMs: number; readonly intervaloMs: number; readonly pestanas: number; readonly margen: number }): number {
  return datos.pestanas * Math.ceil(datos.ventanaMs / datos.intervaloMs) + datos.margen;
}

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

  function vigentesDe(clave: string, ahoraMs: number): number[] {
    if (intentos.size > clavesParaLimpiar) {
      limpiar(ahoraMs);
    }
    return (intentos.get(clave) ?? []).filter((instante) => instante > ahoraMs - configuracion.ventanaMs);
  }

  return {
    intentar(clave, ahoraMs) {
      const vigentes = vigentesDe(clave, ahoraMs);
      if (vigentes.length >= configuracion.maximo) {
        intentos.set(clave, vigentes);
        return false;
      }
      intentos.set(clave, [...vigentes, ahoraMs]);
      return true;
    },
    superado(clave, ahoraMs) {
      return vigentesDe(clave, ahoraMs).length >= configuracion.maximo;
    },
    registrar(clave, ahoraMs) {
      intentos.set(clave, [...vigentesDe(clave, ahoraMs), ahoraMs]);
    },
    reiniciar() {
      intentos.clear();
    },
  };
}
