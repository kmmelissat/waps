export interface Marca {
  readonly nombreVisible: string;
  readonly logoTexto: string;
  readonly colorPrimario: string;
  readonly textoSobrePrimario: string;
  readonly colorAcento: string;
  readonly colorDeEnlace: string;
}

function luminancia(color: string): number {
  const valor = Number.parseInt(color.slice(1), 16);
  const canales = [(valor >> 16) & 255, (valor >> 8) & 255, valor & 255].map((canal) => {
    const normal = canal / 255;
    return normal <= 0.03928 ? normal / 12.92 : ((normal + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (canales[0] ?? 0) + 0.7152 * (canales[1] ?? 0) + 0.0722 * (canales[2] ?? 0);
}

/** Marca · Medir el contraste entre dos colores hexadecimales */
export function contraste(a: string, b: string): number {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return ((claro ?? 0) + 0.05) / ((oscuro ?? 0) + 0.05);
}

export const contrasteMinimo = 4.5;
export const colorDeTexto = "#1C1C1E";
export const colorDeFondoDeLaTienda = "#FFFFFF";
export const colorDeFondoDelPanel = "#F7F7F5";

/** Marca · Convertir la marca del comercio en las variables de estilo de la interfaz */
export function variablesDeMarca(marca: Marca): Record<string, string> {
  return {
    "--primary": marca.colorPrimario,
    "--primary-foreground": marca.textoSobrePrimario,
    "--marca-acento": marca.colorAcento,
    "--marca-enlace": marca.colorDeEnlace,
  };
}
