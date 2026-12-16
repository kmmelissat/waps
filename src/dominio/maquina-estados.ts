export interface MaquinaEstados {
  readonly inicial: string;
  readonly transiciones: Readonly<Record<string, readonly string[]>>;
}

function estadosAlcanzables(maquina: MaquinaEstados, desde: string): Set<string> {
  const vistos = new Set<string>([desde]);
  const pendientes = [desde];
  while (pendientes.length > 0) {
    const actual = pendientes.pop();
    if (actual === undefined) {
      break;
    }
    for (const siguiente of maquina.transiciones[actual] ?? []) {
      if (!vistos.has(siguiente)) {
        vistos.add(siguiente);
        pendientes.push(siguiente);
      }
    }
  }
  return vistos;
}

/** Configuración · Revisar que un diagrama de estados esté bien armado */
export function validarMaquina(maquina: MaquinaEstados): string[] {
  const problemas: string[] = [];
  const estados = Object.keys(maquina.transiciones);

  if (!estados.includes(maquina.inicial)) {
    problemas.push(`El estado inicial "${maquina.inicial}" no está definido`);
    return problemas;
  }

  for (const [estado, destinos] of Object.entries(maquina.transiciones)) {
    for (const destino of destinos) {
      if (!estados.includes(destino)) {
        problemas.push(`"${estado}" apunta a "${destino}", que no está definido`);
      }
      if (destino === estado) {
        problemas.push(`"${estado}" apunta a sí mismo`);
      }
    }
  }

  const finales = estados.filter((estado) => (maquina.transiciones[estado] ?? []).length === 0);
  if (finales.length === 0) {
    problemas.push("No hay ningún estado final");
  }

  const alcanzables = estadosAlcanzables(maquina, maquina.inicial);
  for (const estado of estados) {
    if (!alcanzables.has(estado)) {
      problemas.push(`"${estado}" no se puede alcanzar desde "${maquina.inicial}"`);
    }
    const llegaAFinal = [...estadosAlcanzables(maquina, estado)].some((alcanzado) =>
      finales.includes(alcanzado),
    );
    if (!llegaAFinal) {
      problemas.push(`Desde "${estado}" no se puede llegar a ningún estado final`);
    }
  }

  return problemas;
}

export function transicionPermitida(maquina: MaquinaEstados, de: string, a: string): boolean {
  return (maquina.transiciones[de] ?? []).includes(a);
}

/** Configuración · Dibujar un diagrama de estados */
export function aMermaid(maquina: MaquinaEstados): string {
  const lineas = ["stateDiagram-v2", `  [*] --> ${maquina.inicial}`];
  for (const [estado, destinos] of Object.entries(maquina.transiciones)) {
    for (const destino of destinos) {
      lineas.push(`  ${estado} --> ${destino}`);
    }
    if (destinos.length === 0) {
      lineas.push(`  ${estado} --> [*]`);
    }
  }
  return lineas.join("\n");
}
