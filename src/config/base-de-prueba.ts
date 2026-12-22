const baseDePruebaPorDefecto = "comercio_test";
const formaPermitida = /^comercio(_[a-z0-9]+)*_test$/;

/** Pruebas · Elegir el nombre de la base de pruebas de una sesión */
export function nombreDeBaseDePrueba(pedido: string | undefined): string {
  const nombre = pedido === undefined || pedido === "" ? baseDePruebaPorDefecto : pedido;
  if (!formaPermitida.test(nombre)) {
    throw new Error(`BASE_DE_PRUEBA "${nombre}" no es válida: usa comercio_<sesión>_test, solo minúsculas, números y guiones bajos.`);
  }
  return nombre;
}

/** Pruebas · Armar la URL de la base de pruebas de una sesión */
export function urlDeBaseDePrueba(pedido: string | undefined): string {
  return `postgres://comercio:comercio@localhost:5433/${nombreDeBaseDePrueba(pedido)}`;
}
