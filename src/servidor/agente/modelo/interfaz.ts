export interface LlamadaAHerramienta {
  readonly id: string;
  readonly nombre: string;
  readonly argumentos: string;
}

export interface DefinicionDeHerramienta {
  readonly nombre: string;
  readonly descripcion: string;
  readonly parametros: Readonly<Record<string, unknown>>;
}

export type MensajeAlModelo =
  | { readonly rol: "sistema" | "usuario"; readonly contenido: string }
  | {
      readonly rol: "modelo";
      readonly contenido: string | null;
      readonly llamadas: readonly LlamadaAHerramienta[];
      readonly continuacion?: readonly unknown[] | undefined;
    }
  | { readonly rol: "herramienta"; readonly llamadaId: string; readonly contenido: string };

export interface PeticionAlModelo {
  readonly mensajes: readonly MensajeAlModelo[];
  readonly herramientas: readonly DefinicionDeHerramienta[];
  readonly maximoDeTokensDeSalida: number;
  readonly senal?: AbortSignal | undefined;
}

export interface UsoDeTokens {
  readonly entrada: number;
  readonly entradaEnCache: number;
  readonly escrituraEnCache: number;
  readonly salida: number;
}

export interface RespuestaDelModelo {
  readonly texto: string | null;
  readonly llamadas: readonly LlamadaAHerramienta[];
  readonly uso: UsoDeTokens;
  readonly cortada: boolean;
  readonly continuacion?: readonly unknown[] | undefined;
}

export interface ClienteDeModelo {
  readonly responder: (peticion: PeticionAlModelo) => Promise<RespuestaDelModelo>;
}
