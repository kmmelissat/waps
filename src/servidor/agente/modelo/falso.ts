import type { ClienteDeModelo, PeticionAlModelo, RespuestaDelModelo } from "./interfaz";

type Guion = readonly RespuestaDelModelo[] | ((peticion: PeticionAlModelo) => RespuestaDelModelo);

/** Agente · Cliente de modelo falso con respuestas guionadas para probar sin pagar */
export function crearClienteFalso(guion: Guion): ClienteDeModelo & { readonly peticiones: readonly PeticionAlModelo[] } {
  const peticiones: PeticionAlModelo[] = [];
  return {
    peticiones,
    responder: (peticion) =>
      new Promise((resolver) => {
        peticiones.push({ ...peticion, mensajes: [...peticion.mensajes] });
        const respuesta = typeof guion === "function" ? guion(peticion) : guion[peticiones.length - 1];
        if (respuesta === undefined) {
          throw new Error("El guion del cliente falso se quedó sin respuestas");
        }
        resolver(respuesta);
      }),
  };
}
