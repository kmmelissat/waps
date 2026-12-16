export type TipoDeCampo = "texto" | "numero" | "opcion" | "fecha";

export interface DefinicionDeCampo {
  readonly clave: string;
  readonly etiqueta: string;
  readonly tipo: TipoDeCampo;
  readonly obligatorio: boolean;
  readonly unico: boolean;
  readonly opciones?: readonly string[] | undefined;
}

export type Atributos = Readonly<Record<string, unknown>>;

function problemaDeValor(definicion: DefinicionDeCampo, valor: unknown): string | null {
  switch (definicion.tipo) {
    case "texto":
      return typeof valor === "string" && valor.trim() !== "" ? null : "debe ser un texto";
    case "numero":
      return typeof valor === "number" && Number.isFinite(valor) ? null : "debe ser un número";
    case "fecha":
      return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)
        ? null
        : "debe ser una fecha AAAA-MM-DD";
    case "opcion":
      return typeof valor === "string" && (definicion.opciones ?? []).includes(valor)
        ? null
        : `debe ser una de: ${(definicion.opciones ?? []).join(", ")}`;
  }
}

/** Inventario · Validar los campos propios de un producto */
export function validarAtributos(
  definiciones: readonly DefinicionDeCampo[],
  atributos: Atributos,
): string[] {
  const problemas: string[] = [];
  const conocidas = new Set(definiciones.map((definicion) => definicion.clave));

  for (const definicion of definiciones) {
    const valor = atributos[definicion.clave];
    if (valor === undefined || valor === null) {
      if (definicion.obligatorio) {
        problemas.push(`${definicion.etiqueta} es obligatorio`);
      }
      continue;
    }
    const problema = problemaDeValor(definicion, valor);
    if (problema !== null) {
      problemas.push(`${definicion.etiqueta} ${problema}`);
    }
  }

  for (const clave of Object.keys(atributos)) {
    if (!conocidas.has(clave)) {
      problemas.push(`El campo "${clave}" no existe en esta categoría`);
    }
  }
  return problemas;
}
