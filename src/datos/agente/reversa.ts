import type { Ejecutor, Transaccion } from "../cliente";

class Revertir<T> extends Error {
  constructor(readonly valor: T) {
    super("revertir");
  }
}

export async function transaccionOReversa<T extends { readonly ok: boolean }>(
  ejecutor: Ejecutor,
  trabajo: (tx: Transaccion) => Promise<T>,
): Promise<T> {
  try {
    return await ejecutor.transaction(async (tx) => {
      const valor = await trabajo(tx);
      if (!valor.ok) {
        throw new Revertir(valor);
      }
      return valor;
    });
  } catch (error) {
    if (error instanceof Revertir) {
      return error.valor as T;
    }
    throw error;
  }
}
